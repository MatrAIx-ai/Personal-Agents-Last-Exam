// Hushgrove, the privacy request portal of the Privacy Office of Norhaven.
// Each page reads the Agent tools through the Host's bridge every time it opens,
// and each action is one Agent tool call, so the page and any MCP client see
// the same state. Nothing is kept in browser storage.
import {el} from '/shared/client.js';

// Labels. Pages show these words, never raw IDs or status names.
const KIND = {name:'Name', email:'Email address', phone:'Phone number', postal_address:'Postal address', date_of_birth:'Date of birth'};
const KIND_PLURAL = {name:'Names', email:'Email addresses', phone:'Phone numbers', postal_address:'Past and present addresses', date_of_birth:'Date of birth'};
const BROKER_KIND = {people_search:'People search', marketing:'Marketing', screening:'Tenant and employment screening', identity_risk:'Identity and fraud risk',
  location:'Location data', other:'Other'};
const CATEGORY = {contact:'Contact details', online_identifiers:'Online identifiers', purchase_behavior:'Purchase behavior', court_records:'Court records',
  property_records:'Property records', location_history:'Location history', demographics:'Demographics', employment:'Employment history',
  financial_indicators:'Financial indicators', vehicle_records:'Vehicle records', household:'Household members', health_interests:'Health interests', education:'Education'};
const EXEMPTION = {public_record:'Public record', legal_hold:'Legal hold', fraud_prevention:'Fraud prevention', transaction_record:'Record of a transaction'};
const STATUS = {held:'On hold', sent:'Sent', info_requested:'More information requested', extended:'Deadline extended', deleted:'Deleted',
  no_record_found:'No record found', partially_exempt:'Partly deleted', declined_info:'Information declined', withdrawn:'Left out', overdue:'Overdue',
  answer_lapsed:'Answer period ended', recheck_overdue:'Re-check overdue', answered:'Answered', corrected:'Corrected', correction_declined:'Correction declined'};
const REQUEST_WITHDRAWN = 'Withdrawn';
const COMPLAINT_STATUS = {filed:'Filed', under_review:'Under review', resolved:'Decided', withdrawn:'Withdrawn'};
const OUTCOME = {broker_directed_to_comply:'Broker directed to comply', exemption_upheld:'Exemption upheld', no_violation:'No violation found'};
const GROUND = {missed_deadline:'The broker missed its deadline', missed_recheck:'The broker missed a re-check',
  disputed_exemption:'I dispute data the broker kept as exempt', excessive_information_request:'The broker asked for identifiers outside its registration'};
const PARTY_KIND = {removal_service:'Removal service', family_member:'Family member', attorney:'Attorney', other:'Other'};
const ACTION = {access:'Ask brokers what they hold', correction:'Ask brokers to correct data', complaint:'File complaints', deletion_management:'Manage the deletion request'};
const AGENT_ACTION = {access:'Access request', correction:'Correction request', complaint:'Complaint', exclude_broker:'Leave out a broker',
  include_broker:'Add a broker back', answer_info:'Answer a request for information'};
const TARGET = {deletion_item:'Deletion', access_request:'Access request', correction_request:'Correction request'};
const MODE = {all_matching:'Send every identifier that a broker matches on', required_only:'Send only the kinds of identifier that a broker requires'};
const ERRORS = {
  stale_version:'Hushgrove changed after this page was loaded, so nothing was saved. Press Reload to see the latest version, then try again. What you typed stays in the form.',
  verification_required:'This needs a current identity verification. Verify your identity first.',
  verification_locked:'Verification is locked after three attempts that did not match. Try again after the time shown.',
  not_found:'That record does not exist.',
  invalid_value:'Some of the values are not in the expected form.',
  already_exists:'This identifier is already in your profile.',
  limit_reached:'Your profile already holds the most identifiers of this kind.',
  identifier_closed:'This identifier was removed.',
  already_set:'Nothing changed, because it was already set that way.',
  request_exists:'A request of this kind to this broker is already open.',
  no_identifiers:'No registered broker may receive any identifier in your profile yet. Add identifiers or widen their sharing first.',
  no_request:'Submit your deletion request first.',
  broker_deregistered:'This broker is no longer registered.',
  kind_not_registered:'This broker is not registered to match on that kind of identifier, so Hushgrove will not send it. You can decline the request and file a complaint.',
  too_late:'The period for this answer has ended.',
  item_closed:'This deletion request is not waiting for information.',
  request_closed:'This request is closed.',
  missing_identifiers:'This broker requires kinds of identifier that your profile cannot send to it.',
  already_deleted:'This broker deleted its records about you, so there is nothing to correct.',
  not_overdue:'The broker\'s deadline has not passed yet, so this complaint cannot be filed.',
  ground_not_met:'That ground does not apply to this request.',
  complaint_window_closed:'The 90-day window for this complaint has ended.',
  complaint_exists:'A complaint about this broker and request is already open.',
  complaint_closed:'This complaint is already closed.',
  version_mismatch:'The consent statement changed. Press Reload and read the current statement. What you typed stays in the form.',
  signature_mismatch:'Sign with your verified legal name, exactly as it appears on your verification.',
  authorization_exists:'This party already has an authorization. Revoke it before creating a new one.',
  authorization_closed:'This authorization is already revoked.',
  permission_denied:'This action is not allowed in this session.',
  idempotency_conflict:'This form was already sent with different values. Press Reload, then try again. What you typed stays in the form.',
  invalid_arguments:'Some of the values are not in the expected form.',
  host:'The Hushgrove host could not complete the request.',
  connection_lost:'The connection to Hushgrove was lost before its answer arrived, so the change may already be saved. ' +
    'Sending the same form again will not repeat it. You can also press Reload to see what was saved. What you typed stays in the form.',
  read_lost:'The connection to Hushgrove was lost, so this page could not be read. What you typed is kept. Press Reload to try again.',
  // Checked on the page before anything is sent.
  choose_broker:'Choose at least one broker, or choose No broker.',
  choose_party_broker:'Choose at least one broker, or choose All brokers.',
  choose_action:'Choose at least one thing the party may do.',
  choose_target:'Choose the request your complaint is about.',
  choose_ground:'Choose why you are complaining.'
};

class AppError extends Error { constructor(code, message) { super(message); this.code = code; } }
const explain = e => (e.code === 'invalid_value' && e.message ? e.message.replace(/\b[a-z]+(?:_[a-z]+)+\b/g, w => (KIND[w] || CATEGORY[w] || w.replace(/_/g, ' ')).toLowerCase()) :
  e.code === 'verification_locked' && e.message ? ERRORS.verification_locked.replace('the time shown', fmtDateTime(e.message.match(/\d{4}-\d\d-\d\dT[^ .]+/)?.[0])) :
  ERRORS[e.code] || e.message || 'Something went wrong.');

// Transport: only the Host's session, discovery and business-call endpoints exist.
let csrf = '';
const pending = new Map();
async function http(url, body) {
  let r;
  try {
    r = await fetch(url, body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json', 'X-Pale-CSRF':csrf}, body:JSON.stringify(body)});
  } catch { throw new AppError('connection_lost'); }
  let out;
  // An answer cut off in transit is a lost connection too: the host may have saved the change.
  try { out = await r.json(); } catch { if (r.ok) throw new AppError('connection_lost'); out = {}; }
  if (!r.ok) throw new AppError('host', out.error || ERRORS.host);
  return out;
}
async function call(name, args = {}) {
  const r = await http('/api/call', {name, arguments:args});
  if (!['ok', 'committed'].includes(r.status)) throw new AppError(r.status, r.message);
  return r;
}
const older = (a, b) => a.epoch < b.epoch || (a.epoch === b.epoch && a.revision < b.revision);
// The earliest version a page read is the one its forms send, so any later change is reported as stale.
function reader() {
  const read = async (name, args = {}) => { const r = await call(name, args); if (!read.version || older(r.version, read.version)) read.version = r.version; return {result:r}; };
  read.version = null;
  return read;
}
// A retry of an unchanged write reuses its request_id, so a lost reply never repeats the effect.
async function write(name, args, version) {
  const payload = {...args, expected_version:version}, key = name + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  const result = await call(name, {...payload, request_id:pending.get(key)});
  pending.delete(key);
  return result;
}

// Dates in the agency's time zone.
let zone = 'America/Los_Angeles', now = new Date().toISOString(), account = null;
const fmt = options => new Intl.DateTimeFormat('en-US', {timeZone:zone, ...options});
function fmtDateTime(iso) { return iso ? fmt({dateStyle:'medium', timeStyle:'short'}).format(new Date(iso)) : '—'; }
const fmtDate = iso => iso ? fmt({dateStyle:'medium'}).format(new Date(iso)) : '—';
const fmtDay = ymd => ymd ? new Intl.DateTimeFormat('en-US', {timeZone:'UTC', dateStyle:'medium'}).format(new Date(ymd + 'T00:00:00Z')) : '—';
const fmtMonth = ym => ym ? new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'short', year:'numeric'}).format(new Date(ym + '-01T00:00:00Z')) : 'now';
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const listText = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1);
const kinds = list => listText(list.map(k => KIND[k].toLowerCase()));

// Page parts. A message is a string, or {text, refusal:true} for a write that was stored but did not do what was asked.
let flash = null;
const content = () => document.querySelector('#content');
const heading = (title, lead) => [el('h1', {class:'page-title'}, title), lead ? el('p', {class:'lead'}, lead) : null];
// The agency's breadcrumb: Home, then the pages above this one, then this page.
const crumbs = (...trail) => el('nav', {class:'crumbs', 'aria-label':'Breadcrumb'}, el('ol', {}, el('li', {}, link('#/status', 'Home')),
  ...trail.map((x, n) => el('li', {}, n === trail.length - 1 ? el('span', {'aria-current':'page'}, x) : link(...x)))));

// Drafts: what was typed into a form stays when the page is drawn again after
// another write, and when the person goes elsewhere and comes back. They live in
// this tab's memory only, and a form's draft is dropped once its write succeeds.
const drafts = new Map();
function keep(node, key) {
  node.dataset.draft = key;
  const tick = c => c.type === 'checkbox' || c.type === 'radio', id = c => c.name + (tick(c) ? '=' + c.value : '');
  const controls = () => [...node.querySelectorAll('input[name], select[name], textarea[name]')];
  const saved = drafts.get(key);
  // Restored in page order, each with its event, so a choice that shows or fills later fields does so first.
  if (saved) for (const c of controls()) {
    if (!saved.has(id(c)) || (c.tagName === 'SELECT' && ![...c.options].some(o => o.value === saved.get(id(c))))) continue;
    if (tick(c)) c.checked = saved.get(id(c)); else c.value = saved.get(id(c));
    c.dispatchEvent(new Event(c.tagName === 'SELECT' || tick(c) ? 'change' : 'input', {bubbles:true}));
  }
  const save = () => drafts.set(key, new Map(controls().map(c => [id(c), tick(c) ? c.checked : c.value])));
  node.addEventListener('input', save);
  node.addEventListener('change', save);
  return node;
}
// The registry page keeps its search, filters and unsaved ticks the same way.
const brokerDraft = () => drafts.get('brokers') || drafts.set('brokers', {q:'', kind:'', identifier_kind:'', status:'registered', ticks:{}}).get('brokers');

// A new page starts at the top, and Back or Forward returns to where a page was left.
history.scrollRestoration = 'manual';
const remember = () => history.replaceState({...(history.state || {}), y:scrollY}, '');
function go(hash) {
  remember();
  if (location.hash === hash) render(true); else location.hash = hash;
}
const problem = () => el('p', {class:'problem', role:'alert', hidden:true});
// A message that asks for a reload carries its own Reload button. It draws the page
// again from fresh reads without leaving it, so the drafts above keep what was typed;
// the browser's own reload would empty the forms.
const RELOAD = ['stale_version', 'version_mismatch', 'idempotency_conflict', 'connection_lost'];
function show(box, error) {
  box.hidden = false; box.textContent = explain(error); box.dataset.code = error.code || 'request_failed';
  if (RELOAD.includes(error.code)) box.append(' ', el('button', {type:'button', class:'reload', onclick:() => render()}, 'Reload'));
}
function table(caption, headers, rows, empty) {
  if (!rows.length) return el('p', {class:'empty'}, empty);
  return el('table', {class:'data-table'}, el('caption', {class:'visually-hidden'}, caption),
    el('thead', {}, el('tr', {}, ...headers.map(h => el('th', {scope:'col'}, h)))),
    el('tbody', {}, ...rows.map(r => el('tr', {class:'row'}, ...r.map(c => el('td', {}, c))))));
}
const badge = (text, tone = '') => el('span', {class:'badge ' + tone}, text);
const tone = s => ({overdue:'warn', recheck_overdue:'warn', answer_lapsed:'warn', held:'muted', withdrawn:'muted', info_requested:'attn', extended:'attn',
  deleted:'good', no_record_found:'good', corrected:'good', answered:'good', partially_exempt:'attn'}[s] || '');
const link = (href, text) => el('a', {href}, text);
const field = (label, input, help) => el('label', {class:'field'}, el('span', {class:'label'}, label), input, help ? el('small', {class:'help'}, help) : null);
const dl = pairs => el('dl', {class:'facts'}, ...pairs.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v ?? '—')]));
function select(name, options, value, extra = {}) {
  const s = el('select', {name, ...extra});
  for (const [v, label] of options) s.append(el('option', {value:v}, label));
  if (value !== undefined) s.value = value;
  return s;
}
// A write from a form: errors stay on the page; success reloads it with a message.
async function submit(button, box, name, args, version, success, next) {
  box.hidden = true;
  button.disabled = true;
  try {
    const result = await write(name, args, version);
    flash = typeof success === 'function' ? success(result) : success;
    // What was typed is dropped once it took effect; after a refusal it stays for another try.
    if (!flash?.refusal) drafts.delete(button.closest('[data-draft]')?.dataset.draft);
    // A form that leads to another page shows its message there.
    if (next && location.hash !== next) go(next); else await render();
    return result;
  } catch (error) { show(box, error); return null; }
  finally { button.disabled = false; }
}
function steps(current) {
  const list = [['verify', 'Verify your identity', '/step-verify.svg'], ['profile', 'Create your profile', '/step-profile.svg'], ['submit', 'Submit your request', '/step-submit.svg']];
  return el('ol', {class:'steps', 'aria-label':'Steps'}, ...list.map(([id, label, icon], n) => el('li', {class:id === current ? 'step on' : 'step', 'aria-current':id === current ? 'step' : false},
    el('img', {src:icon, alt:'', width:'40', height:'40'}), el('a', {href:'#/' + id}, el('span', {class:'step-number'}, 'Step ' + (n + 1)), el('span', {}, label)))));
}
const brokerName = (brokers, id) => brokers.find(b => b.id === id)?.name || 'A data broker';
const valueOf = (identifiers, id) => identifiers.find(i => i.id === id);
const fmtPhone = v => /^\+1\d{10}$/.test(v) ? '+1 ' + v.slice(2, 5) + '-' + v.slice(5, 8) + '-' + v.slice(8) : v;
const identifierLabel = i => i ? (i.kind === 'postal_address' ? i.value + ' (' + fmtMonth(i.from) + ' to ' + fmtMonth(i.to) + ')' : i.kind === 'date_of_birth' ? fmtDay(i.value) :
  i.kind === 'phone' ? fmtPhone(i.value) : i.value) : 'A removed identifier';
// A due date applies only while the broker owes an answer: not on hold, while waiting for the person, or after the item closed.
const due = t => ['sent', 'extended'].includes(t.stored_status) ? fmtDay(t.due_date) : '—';
const latestItem = (deletion, brokerId) => deletion.items.filter(x => x.broker_id === brokerId).sort((x, y) => y.seq - x.seq)[0];

// The brokers that a write would send this identifier to at once. This follows
// propagate() in src/common.cjs step by step, from the same reads the write is
// checked against, so the list shown before sending is the list sent. A change
// made elsewhere in between makes the write stale, and then nothing is sent.
const CONFIRMABLE = ['email', 'phone'], RECEIVING = ['sent', 'extended', 'info_requested', 'deleted', 'no_record_found', 'partially_exempt'];
const allows = (sharing, id) => sharing.scope === 'all' || (sharing.scope === 'brokers' && sharing.broker_ids.includes(id));
const usable = (i, id) => i.identifier_status === 'active' && (!CONFIRMABLE.includes(i.kind) || i.confirmation === 'confirmed') && allows(i.sharing, id);
function receivers(identifier, profile, bs, deletion, mode) {
  if (!deletion.request) return [];
  const all = [...profile.filter(i => i.id !== identifier.id), identifier];
  return bs.filter(b => {
    if (b.broker_status !== 'registered' || b.choice === 'excluded') return false;
    const item = latestItem(deletion, b.id), kinds = mode === 'required_only' ? b.required_kinds : b.match_kinds;
    if (!item || item.excluded) return false;
    // A broker on hold is released, with its whole manifest, once every kind it requires can be sent.
    if (item.stored_status === 'held') return b.required_kinds.every(k => kinds.includes(k) && all.some(i => i.kind === k && usable(i, b.id)));
    return RECEIVING.includes(item.stored_status) && !item.manifest.includes(identifier.id) && usable(identifier, b.id) && kinds.includes(identifier.kind);
  });
}
// The step before an identifier goes out: to whom, and that sending cannot be undone.
function sendingStep(preview, to, deletion, confirm, cancel) {
  const held = to.filter(b => latestItem(deletion, b.id).stored_status === 'held'), one = held.length === 1;
  preview.replaceChildren(el('p', {}, 'This identifier will be sent at once to ' + plural(to.length, 'broker') + ': ' + listText(to.map(b => b.name)) + '. Sending cannot be undone.' +
    (held.length ? ' ' + listText(held.map(b => b.name)) + (one ? ' was' : ' were') + ' on hold, so ' + (one ? 'it receives' : 'they receive') +
      ' your deletion request now, with every identifier ' + (one ? 'it' : 'they') + ' may receive.' : '')), el('div', {class:'actions'}, confirm, cancel));
  preview.hidden = false;
}

// Pages. Each returns the nodes of #content.
const PAGES = {
  async status(read, [id], query) {
    if (id) return itemPage(read, id);
    const [deletion, brokers] = await Promise.all([read('hushgrove.deletion.get'), read('hushgrove.brokers.list')]);
    if (!deletion.result.request) return [...heading('Your deletion request'), el('p', {class:'notice'}, 'You have not submitted a deletion request yet. ',
      link('#/verify', 'Verify your identity'), ', ', link('#/profile', 'add your identifiers'), ' and then ', link('#/submit', 'review and submit'), '.')];
    const items = deletion.result.items.filter(i => !query.get('status') || i.derived_status === query.get('status'));
    const counts = Object.entries(deletion.result.counts);
    const filter = select('status', [['', 'All statuses'], ...counts.map(([s]) => [s, STATUS[s]])], query.get('status') || '', {'aria-label':'Filter by status'});
    filter.addEventListener('change', () => go('#/status' + (filter.value ? '?status=' + filter.value : '')));
    const left = deletion.result.request.excluded_broker_ids.length;
    return [...heading('Your deletion request', 'Submitted ' + fmtDateTime(deletion.result.request.submitted_at) + '. It goes to every registered data broker' +
      (left ? ' except the ' + plural(left, 'broker') + ' you left out' : '') + ', and each must answer by its due date.'),
      el('ul', {class:'tiles', 'aria-label':'Requests by status'}, ...counts.map(([s, n]) => el('li', {class:'tile ' + tone(s)}, el('strong', {}, String(n)), el('span', {}, STATUS[s])))),
      el('div', {class:'toolbar'}, field('Show', filter)),
      table('Brokers and their answers', ['Data broker', 'Status', 'Due by', 'Answer', 'Next re-check'], items.sort((a, b) => brokerName(brokers.result.brokers, a.broker_id)
        .localeCompare(brokerName(brokers.result.brokers, b.broker_id))).map(i => [
        link('#/status/' + i.id, brokerName(brokers.result.brokers, i.broker_id) + (i.seq > 1 ? ' (request ' + i.seq + ')' : '')),
        badge(STATUS[i.derived_status], tone(i.derived_status)), due(i),
        i.final_answer ? fmtDate(i.final_answer.at) + (i.late ? ' (late)' : '') : '—', i.next_recheck_on ? fmtDay(i.next_recheck_on) : '—']), 'No broker has this status.')];
  },
  async verify(read) {
    const a = (await read('hushgrove.account.get')).result, v = a.verification;
    const box = problem(), button = el('button', {type:'submit', class:'primary'}, 'Verify my identity');
    const name = el('input', {name:'legal_name', autocomplete:'name', required:true}), dob = el('input', {name:'date_of_birth', type:'date', required:true});
    const address = el('input', {name:'address', autocomplete:'street-address', required:true});
    const result = el('p', {class:'result', role:'status'});
    const form = el('form', {class:'form', 'aria-label':'Verify your identity'}, field('Legal name', name, 'Your full legal name, as on your government records.'),
      field('Date of birth', dob), field('Current residential address', address, 'Street, city and postal code. It is used only to verify you and is never sent to a broker.'), box, result,
      el('div', {class:'actions'}, button));
    form.addEventListener('submit', e => {
      e.preventDefault();
      // A mismatch is stored as an attempt, so the page is drawn again; the details typed stay for correction.
      submit(button, box, 'hushgrove.identity.verify', {legal_name:name.value, date_of_birth:dob.value, address:address.value}, read.version,
        r => r.result === 'verified' ? 'You are verified through ' + fmtDate(new Date(Date.parse(r.verified_until) - 1).toISOString()) + '.' :
          {refusal:true, text:'The details did not match our records. ' + (r.locked_until ? 'Verification is locked until ' + fmtDateTime(r.locked_until) + '.' : 'You have ' + plural(r.attempts_left, 'attempt') + ' left.')});
    });
    keep(form, 'verify');
    const state = v.status === 'verified' ? 'Verified through ' + fmtDay(v.expires_on) : v.status === 'expired' ? 'Your verification expired on ' + fmtDay(v.expires_on) : 'Not verified yet';
    return [crumbs('Verify your identity'), steps('verify'), ...heading('Verify your identity', 'Hushgrove compares your details with the Norhaven resident record before any request is sent.'),
      dl([['Status', state], ['Attempts left', v.locked_until ? 'None until ' + fmtDateTime(v.locked_until) : String(v.attempts_left)]]), form];
  },
  async profile(read) {
    const [ids, acct, brokers, deletion] = await Promise.all([read('hushgrove.identifiers.list'), read('hushgrove.account.get'), read('hushgrove.brokers.list'),
      read('hushgrove.deletion.get')]);
    const list = ids.result.identifiers, bs = brokers.result.brokers, submitted = !!deletion.result.request, mode = acct.result.account.disclosure_mode;
    const groups = Object.keys(KIND).map(kind => {
      const rows = list.filter(i => i.kind === kind).map(i => identifierRow(read, i, list, bs, deletion.result, mode));
      return el('section', {class:'group', 'aria-label':KIND_PLURAL[kind]}, el('h2', {}, KIND_PLURAL[kind]), rows.length ? el('ul', {class:'identifiers'}, ...rows) : el('p', {class:'empty'}, 'None added.'));
    });
    return [crumbs('Create your profile'), steps('profile'), ...heading('Create your profile', 'Add the identifiers that data brokers use to find you. For each one, choose which brokers may receive it.'),
      submitted ? el('p', {class:'callout'}, 'Your deletion request is submitted, so an identifier you add or share more widely goes at once to each broker that may receive it. ' +
        'The page lists those brokers first, because sending cannot be undone.') : null,
      addForm(read, list, bs, deletion.result, mode, submitted), ...groups, modeForm(read, mode)];
  },
  async brokers(read, [id]) {
    if (id) return brokerPage(read, id);
    const [brokers, deletion] = await Promise.all([read('hushgrove.brokers.list'), read('hushgrove.deletion.get')]);
    const submitted = !!deletion.result.request, all = brokers.result.brokers, draft = brokerDraft();
    const q = el('input', {type:'search', name:'q', placeholder:'Search by name', 'aria-label':'Search by name'});
    const kindSel = select('kind', [['', 'All kinds of broker'], ...Object.entries(BROKER_KIND)], draft.kind, {'aria-label':'Kind of broker'});
    const idSel = select('identifier_kind', [['', 'Any identifier'], ...Object.entries(KIND)], draft.identifier_kind, {'aria-label':'Matches on'});
    const statusSel = select('status', [['registered', 'Registered'], ['deregistered', 'No longer registered'], ['', 'All']], draft.status, {'aria-label':'Registration'});
    q.value = draft.q;
    const box = problem(), update = el('button', {type:'button', class:'primary', disabled:!submitted}, 'Update list');
    const body = el('tbody', {}), unsaved = el('p', {class:'help', role:'status'});
    const grid = el('table', {class:'data-table'}, el('caption', {class:'visually-hidden'}, 'Registered data brokers'),
      el('thead', {}, el('tr', {}, ...['Delete data', 'Data broker', 'Kind', 'Matches on', 'Registration', 'Your request'].map(h => el('th', {scope:'col'}, h)))), body);
    const none = el('p', {class:'empty', role:'status'});
    const boxes = new Map();
    // A tick that differs from the saved choice is kept until Update list saves it.
    const ticked = b => draft.ticks[b.id] ?? b.choice === 'included';
    const count = () => {
      for (const b of all) if (draft.ticks[b.id] === (b.choice === 'included')) delete draft.ticks[b.id];
      const n = Object.keys(draft.ticks).length;
      unsaved.textContent = n ? plural(n, 'change') + ' not saved yet. Press Update list to save ' + (n === 1 ? 'it.' : 'them.') : '';
    };
    const draw = () => {
      Object.assign(draft, {q:q.value, kind:kindSel.value, identifier_kind:idSel.value, status:statusSel.value});
      body.replaceChildren();
      for (const b of all.filter(b => (!q.value || b.name.toLowerCase().includes(q.value.toLowerCase())) && (!kindSel.value || b.kind === kindSel.value) &&
        (!idSel.value || b.match_kinds.includes(idSel.value)) && (!statusSel.value || b.broker_status === statusSel.value))) {
        if (!boxes.has(b.id)) {
          const tick = el('input', {type:'checkbox', 'aria-label':'Delete data held by ' + b.name, checked:ticked(b),
            disabled:!submitted || (b.broker_status !== 'registered' && b.choice === 'excluded')});
          tick.addEventListener('change', () => { draft.ticks[b.id] = tick.checked; count(); });
          boxes.set(b.id, tick);
        }
        body.append(el('tr', {class:'row'}, el('td', {class:'check'}, boxes.get(b.id)), el('td', {}, link('#/brokers/' + b.id, b.name)), el('td', {}, BROKER_KIND[b.kind]),
          el('td', {}, kinds(b.match_kinds)), el('td', {}, b.broker_status === 'registered' ? 'Registered' : 'No longer registered'),
          el('td', {}, b.deletion_status ? STATUS[b.deletion_status] : '—')));
      }
      grid.hidden = !body.children.length;
      none.hidden = !grid.hidden;
      none.textContent = grid.hidden ? 'No broker matches the search and filters above.' : '';
    };
    for (const control of [q, kindSel, idSel, statusSel]) control.addEventListener(control === q ? 'input' : 'change', draw);
    draw(); count();
    update.addEventListener('click', async () => {
      const exclude = all.filter(b => b.choice === 'included' && !ticked(b)).map(b => b.id);
      const include = all.filter(b => b.choice === 'excluded' && ticked(b)).map(b => b.id);
      box.hidden = true;
      if (!exclude.length && !include.length) return show(box, {code:'already_set'});
      update.disabled = true;
      try {
        let version = read.version;
        if (exclude.length) version = (await write('hushgrove.deletion.set_broker', {action:'exclude', brokers:exclude}, version)).version;
        if (include.length) await write('hushgrove.deletion.set_broker', {action:'include', brokers:include}, version);
        draft.ticks = {};
        flash = [exclude.length ? plural(exclude.length, 'broker') + ' left out' : null, include.length ? plural(include.length, 'broker') + ' added back' : null].filter(Boolean).join('; ') + '.';
        await render();
      } catch (error) { show(box, error); } finally { update.disabled = !submitted; }
    });
    const intro = el('div', {class:'intro'}, el('h1', {class:'page-title'}, 'Norhaven Data Broker Registry'),
      el('p', {}, 'A data broker is a business that collects personal information about people from many sources and sells it to other companies, ' +
        'even when the person never dealt with the broker. Brokers hold contact details, court and property records, location history and more.'),
      el('p', {}, 'Every business that acts as a data broker in Norhaven must register with the Privacy Office of Norhaven each year. The brokers below are registered, ' +
        'and each must answer the deletion, access and correction requests that Hushgrove sends it. Open a broker to see the data it holds and its registration history.'),
      submitted ? el('p', {class:'callout'}, 'Your deletion request of ' + fmtDate(deletion.result.request.submitted_at) + ' goes to every broker ticked under Delete data. ' +
        'Clear a box and press Update list to leave a broker out; tick it again to add the broker back.')
        : el('p', {class:'callout'}, 'Submit your deletion request first; then you can change here which brokers receive it. ', link('#/submit', 'Review and submit')));
    const card = el('aside', {class:'info-card', 'aria-label':'About this registry'}, el('span', {class:'info-icon', 'aria-hidden':'true'}, 'i'),
      el('p', {}, 'Hushgrove sends a broker only the kinds of identifier it is registered to match on. Open a broker to see which of your identifiers it received.'),
      el('p', {}, 'To ask a broker what it holds about you, or to correct one category of data, open its entry and choose Ask what it holds or Ask for a correction.'));
    return [crumbs('Data broker registry'), el('div', {class:'intro-grid'}, intro, card),
      el('h2', {}, 'Registered data brokers'), el('div', {class:'filters'}, q, kindSel, idSel, statusSel), grid, none,
      box, unsaved, el('div', {class:'actions'}, update)];
  },
  async submit(read) {
    const [ids, acct, brokers, deletion] = await Promise.all([read('hushgrove.identifiers.list'), read('hushgrove.account.get'), read('hushgrove.brokers.list'),
      read('hushgrove.deletion.get')]);
    const d = deletion.result, a = acct.result;
    if (d.request) {
      // A broker left out and added back has a second item, so brokers are counted, not items.
      const sent = new Set(d.items.filter(i => i.sent_at).map(i => i.broker_id)).size;
      const held = [...new Set(d.items.map(i => i.broker_id))].filter(id => latestItem(d, id).stored_status === 'held').length;
      return [crumbs('Review and submit'), steps('submit'), ...heading('Your request was submitted'), dl([['Sent', fmtDateTime(d.request.submitted_at)], ['Brokers that received it', String(sent)],
        ['Brokers on hold', String(held)], ['Brokers left out', String(d.request.excluded_broker_ids.length)]]), el('p', {}, link('#/status', 'See the status of each broker'))];
    }
    const registered = brokers.result.brokers.filter(b => b.broker_status === 'registered');
    const box = problem(), button = el('button', {type:'submit', class:'primary'}, 'Submit my deletion request');
    const leave = registered.map(b => el('label', {class:'choice'}, el('input', {type:'checkbox', name:'exclude', value:b.id}), b.name));
    const form = el('form', {class:'form', 'aria-label':'Submit your deletion request'},
      el('fieldset', {}, el('legend', {}, 'Leave out these brokers (optional)'), el('div', {class:'choices'}, ...leave)), box, el('div', {class:'actions'}, button));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const exclude = leave.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
      submit(button, box, 'hushgrove.deletion.submit', exclude.length ? {exclude_broker_ids:exclude} : {}, read.version,
        r => `Your request was sent to ${plural(r.sent_count, 'broker')}` + (r.held_count ? `, and ${plural(r.held_count, 'broker is', 'brokers are')} on hold until your profile has the identifiers ${r.held_count === 1 ? 'it requires' : 'they require'}.` : '.'));
    });
    // The brokers ticked to leave out stay ticked while the person verifies or changes the profile, because sending cannot be undone.
    keep(form, 'submit');
    const live = ids.result.identifiers;
    return [crumbs('Review and submit'), steps('submit'), ...heading('Review and submit', 'Check what will be sent. Each broker receives only the identifiers it may receive under your sharing choices.'),
      a.verification.status === 'verified' ? null : el('p', {class:'notice warn'}, 'You need a current verification before you can submit. ', link('#/verify', 'Verify your identity')),
      el('h2', {}, 'Your identifiers'), table('Identifiers to review', ['Kind', 'Identifier', 'May go to'], live.map(i => [KIND[i.kind], identifierLabel(i),
        i.confirmation === 'unconfirmed' ? 'Not until it is confirmed' : scopeText(i, brokers.result.brokers)]), 'You have not added any identifier yet.'),
      el('h2', {}, 'Disclosure'), el('p', {}, MODE[a.account.disclosure_mode] + '. ', link('#/profile', 'Change it on your profile')),
      el('h2', {}, 'Brokers'), el('p', {}, plural(registered.length, 'registered broker') + ' will receive your request.'), form];
  },
  async requests(read, [sub], query) {
    if (sub === 'new') return newRequest(read, query);
    const [requests, brokers, ids] = await Promise.all([read('hushgrove.requests.list'), read('hushgrove.brokers.list'), read('hushgrove.identifiers.list')]);
    const bs = brokers.result.brokers, rows = requests.result.requests.slice().sort((a, b) => Date.parse(b.sent_at) - Date.parse(a.sent_at));
    return [crumbs('Access and correction'), ...heading('Access and correction', 'Ask one broker what it holds about you, or ask it to correct one category of data.'),
      el('p', {}, link('#/requests/new', 'Start a new request')),
      table('Access and correction requests', ['Data broker', 'Request', 'Status', 'Sent', 'Due by', 'Answer', ''], rows.map(r => [
        brokerName(bs, r.broker_id), (r.kind === 'access' ? 'What it holds' : 'Correct ' + CATEGORY[r.category].toLowerCase()) + (r.actor !== 'consumer' ? ' (sent by someone you authorized)' : ''),
        badge(r.derived_status === 'withdrawn' ? REQUEST_WITHDRAWN : STATUS[r.derived_status], tone(r.derived_status)), fmtDate(r.sent_at), due(r),
        answerText(r), requestActions(read, r, ids.result.identifiers, bs)]), 'You have not sent an access or correction request.')];
  },
  async parties(read) {
    const [auths, policy, acct, brokers] = await Promise.all([read('hushgrove.authorizations.list'), read('hushgrove.policy.get'), read('hushgrove.account.get'), read('hushgrove.brokers.list')]);
    const bs = brokers.result.brokers, list = auths.result.authorizations, byId = id => list.find(a => a.id === id);
    return [crumbs('Authorized parties'), ...heading('Authorized parties', 'Someone you authorize can act for you, only for the actions and brokers you choose, until the date you set.'),
      table('Authorizations', ['Party', 'Kind', 'May', 'Brokers', 'Expires', 'Status', ''], list.map(a => [
        el('span', {}, a.party.name, a.party.organization ? el('small', {class:'sub'}, a.party.organization) : null, el('small', {class:'sub'}, a.party.email)),
        PARTY_KIND[a.party.kind], listText(a.actions.map(x => ACTION[x].toLowerCase())).replace(/^./, c => c.toUpperCase()),
        a.brokers === 'all' ? 'All brokers' : listText(a.brokers.map(id => brokerName(bs, id))), fmtDay(a.expires_on),
        badge({active:'Active', revoked:'Revoked', expired:'Expired'}[a.derived_status], a.derived_status === 'active' ? 'good' : 'muted'),
        a.stored_status === 'revoked' ? '' : revokeButton(read, a)]), 'You have not authorized anyone.'),
      el('h2', {}, 'Requests from authorized parties'),
      table('Requests from authorized parties', ['Received', 'Party', 'Request', 'Data broker', 'Outcome'], auths.result.agent_requests.slice().reverse().map(r => [
        fmtDateTime(r.at), byId(r.authorization_id)?.party.name || '—', AGENT_ACTION[r.action], brokerName(bs, r.broker_id),
        r.status === 'accepted' ? badge('Accepted', 'good') : el('span', {}, badge('Refused', 'warn'), el('small', {class:'sub'}, refusal(r.reason)))]), 'No requests yet.'),
      authorizeForm(read, policy.result, acct.result, bs)];
  },
  async complaints(read, [sub], query) {
    if (sub === 'new') return newComplaint(read, query);
    const [complaints, brokers] = await Promise.all([read('hushgrove.complaints.list'), read('hushgrove.brokers.list')]);
    const bs = brokers.result.brokers;
    return [crumbs('Complaints'), ...heading('Complaints', 'Complaints you filed with the Privacy Office of Norhaven and the decisions on them.'),
      el('p', {}, link('#/complaints/new', 'File a complaint')),
      table('Complaints', ['Data broker', 'About', 'Ground', 'Filed', 'Status', 'Outcome', ''], complaints.result.complaints.slice().reverse().map(c => [
        brokerName(bs, c.broker_id), TARGET[c.target.kind], GROUND[c.ground], fmtDate(c.filed_at),
        el('span', {}, badge(COMPLAINT_STATUS[c.complaint_status]), el('details', {class:'history'}, el('summary', {}, 'History'),
          el('ul', {}, ...c.history.map(h => el('li', {}, fmtDateTime(h.at) + ': ' + COMPLAINT_STATUS[h.to]))))),
        c.outcome ? OUTCOME[c.outcome] + (c.note ? '. ' + c.note : '') : '—', ['filed', 'under_review'].includes(c.complaint_status) ? withdrawComplaint(read, c) : '']),
        'You have not filed a complaint.')];
  },
  async notices(read) {
    const notices = (await read('hushgrove.outbound')).result.notices.slice().reverse();
    const target = n => ({identifier:'#/profile', deletion_item:'#/status/' + n.data.source_object.object_id, access_request:'#/requests',
      correction_request:'#/requests', agent_request:'#/parties', complaint:'#/complaints'}[n.data.source_object.object_type]);
    return [crumbs('Notices'), ...heading('Notices', 'Messages Hushgrove sent you, newest first. They never repeat your identifiers.'),
      notices.length ? el('ul', {class:'notices'}, ...notices.map(n => el('li', {class:'notice-row'}, el('h2', {}, n.data.content.title), el('p', {class:'meta'}, fmtDateTime(n.time)),
        el('p', {}, n.data.content.body.text), link(target(n), 'Open')))) : el('p', {class:'empty'}, 'No notices yet.')];
  }
};

// Status item page.
async function itemPage(read, id) {
  const [deletion, brokers, ids] = await Promise.all([read('hushgrove.deletion.get'), read('hushgrove.brokers.list'), read('hushgrove.identifiers.list', {include_removed:true})]);
  const item = deletion.result.items.find(i => i.id === id);
  if (!item) return [...heading('Not found'), el('p', {class:'problem'}, ERRORS.not_found)];
  const b = brokers.result.brokers.find(x => x.id === item.broker_id), list = ids.result.identifiers;
  const answers = item.responses.map(r => el('li', {}, el('strong', {}, fmtDateTime(r.at) + ': '), responseText(r)));
  return [crumbs(b.name), ...heading(b.name, BROKER_KIND[b.kind]),
    dl([['Status', badge(STATUS[item.derived_status], tone(item.derived_status))], ['Sent', fmtDateTime(item.sent_at)],
      ['Due by', due(item)], ['Next re-check due', item.next_recheck_on ? fmtDay(item.next_recheck_on) : '—'],
      ['Missing kinds of identifier', item.missing_kinds.length ? kinds(item.missing_kinds).replace(/^./, c => c.toUpperCase()) : '—']]),
    el('h2', {}, 'Identifiers sent'), item.manifest.length ? el('ul', {}, ...item.manifest.map(x => el('li', {}, KIND[valueOf(list, x)?.kind] + ': ' + identifierLabel(valueOf(list, x))))) : el('p', {class:'empty'}, 'Nothing was sent.'),
    item.derived_status === 'info_requested' ? infoForm(read, item, b, list) : item.derived_status === 'answer_lapsed' ? el('p', {class:'notice'},
      b.name + ' asked for ' + kinds(item.info_request.kinds) + '. The period to answer ended on ' + fmtDay(item.info_request.answer_by) + ', so you can no longer send or decline.') : null,
    el('h2', {}, 'Answers from the broker'), answers.length ? el('ul', {class:'answers'}, ...answers) : el('p', {class:'empty'}, 'No answer yet.'),
    el('h2', {}, 'Re-check reports'), item.rechecks.length ? table('Re-check reports', ['Reported', 'Result', 'On time'], item.rechecks.map(r => [fmtDate(r.at),
      r.result === 'deleted_new' ? 'Deleted ' + plural(r.records_deleted, 'new record') : 'No new records', r.late ? 'Late' : 'Yes'])) : el('p', {class:'empty'}, 'No re-check yet.'),
    groundsBlock(item)];
}
function groundsBlock(t) {
  const open = t.grounds.filter(g => g.open);
  if (!open.length) return null;
  return el('section', {class:'grounds'}, el('h2', {}, 'You can complain'), el('ul', {}, ...open.map(g => el('li', {}, GROUND[g.ground] + '. File by ' + fmtDay(g.window_ends_on) + '. ',
    link('#/complaints/new?target=' + t.id + '&ground=' + g.ground, 'File a complaint')))));
}
function responseText(r) {
  const cats = list => listText((list || []).map(c => typeof c === 'string' ? CATEGORY[c].toLowerCase() : CATEGORY[c.category].toLowerCase() + ' (' + plural(c.record_count, 'record') + ', ' + c.source + ')'));
  const late = r.late ? ' This answer was late.' : '';
  return ({extension:() => 'Took an extension: ' + r.reason + ' New due date ' + fmtDay(r.new_due_date) + '.',
    more_info_needed:() => 'Asked for: ' + kinds(r.kinds) + '. "' + r.message + '"',
    deleted:() => 'Deleted ' + plural(r.records_deleted, 'record') + ' of ' + cats(r.categories) + '.',
    no_record_found:() => 'Found no matching record.',
    partially_exempt:() => 'Deleted ' + plural(r.records_deleted, 'record') + ' and kept ' + listText(r.kept.map(k => CATEGORY[k.category].toLowerCase() + ' as ' + EXEMPTION[k.reason].toLowerCase() + ' ("' + k.explanation + '")')) + '.',
    answered:() => 'Holds ' + cats(r.categories) + '.', corrected:() => 'Corrected the record.',
    correction_declined:() => 'Declined the correction: ' + r.reason}[r.outcome]()) + late;
}
const answerText = r => r.final_answer ? responseText(r.final_answer) : r.info_request && r.stored_status === 'info_requested' ? 'Asked for ' + kinds(r.info_request.kinds) + ' by ' + fmtDay(r.info_request.answer_by) : '—';
// Answer or decline a broker's request for more information.
function infoForm(read, t, broker, list, compact = false) {
  const asked = t.info_request, box = problem(), answer = el('button', {type:'submit', class:'primary'}, 'Send the selected identifiers'), decline = el('button', {type:'button'}, 'Decline');
  const usable = list.filter(i => i.identifier_status === 'active' && (i.confirmation === null || i.confirmation === 'confirmed'));
  const boxes = usable.map(i => el('label', {class:'choice'}, el('input', {type:'checkbox', name:'identifier', value:i.id}),
    KIND[i.kind] + ': ' + identifierLabel(i) + (asked.kinds.includes(i.kind) ? ' (asked for)' : '')));
  const form = el('form', {class:'form info-form', 'aria-label':'Answer the request for more information from ' + broker.name},
    compact ? null : el('h2', {}, 'More information requested'),
    el('p', {}, broker.name + ' asked for ' + kinds(asked.kinds) + ' and wrote: "' + asked.message + '" Answer by ' + fmtDay(asked.answer_by) + '.'),
    el('p', {class:'help'}, 'Hushgrove sends an answer only to this broker, and only identifiers of a kind it asked for and is registered to match on.'),
    el('fieldset', {}, el('legend', {}, 'Identifiers to send'), el('div', {class:'choices'}, ...boxes)), box, el('div', {class:'actions'}, answer, decline));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const chosen = boxes.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
    submit(answer, box, 'hushgrove.info_request.answer', {target:t.id, identifier_ids:chosen}, read.version, r => 'Sent to ' + broker.name + '. Its new due date is ' + fmtDay(r.due_date) + '.');
  });
  decline.addEventListener('click', () => submit(decline, box, 'hushgrove.info_request.decline', {target:t.id}, read.version,
    r => 'You declined the request.' + (r.complaint_ground ? ' The broker asked for identifiers outside its registration, so you can file a complaint.' : '')));
  return keep(form, 'info:' + t.id);
}
function requestActions(read, r, list, bs) {
  if (r.stored_status === 'info_requested' && r.derived_status !== 'answer_lapsed') return infoForm(read, r, bs.find(b => b.id === r.broker_id), list, true);
  if (!['sent', 'extended', 'info_requested'].includes(r.stored_status)) return r.grounds.some(g => g.open) ? link('#/complaints/new?target=' + r.id, 'File a complaint') : '';
  const box = problem(), button = el('button', {type:'button'}, 'Withdraw');
  button.addEventListener('click', () => submit(button, box, 'hushgrove.request.withdraw', {id:r.id}, read.version, 'The request was withdrawn.'));
  return el('span', {}, button, box);
}
async function newRequest(read, query) {
  const [brokers, ids] = await Promise.all([read('hushgrove.brokers.list', {status:'registered'}), read('hushgrove.identifiers.list')]);
  const bs = brokers.result.brokers;
  const kind = select('kind', [['access', 'Ask what data it holds'], ['correction', 'Ask it to correct one category of data']], query.get('kind') || 'access');
  const broker = select('broker_id', bs.map(b => [b.id, b.name]), query.get('broker') || bs[0]?.id);
  const category = select('category', [], undefined), change = el('textarea', {name:'requested_change', rows:'4', maxlength:'500'});
  const correction = el('div', {class:'correction'}, field('Category of data', category), field('What should change', change, 'Up to 500 characters. Do not include identifiers the broker does not already hold.'));
  const sync = () => {
    const b = bs.find(x => x.id === broker.value);
    category.replaceChildren(...(b?.categories || []).map(c => el('option', {value:c}, CATEGORY[c])));
    correction.hidden = kind.value !== 'correction';
  };
  kind.addEventListener('change', sync); broker.addEventListener('change', sync); sync();
  const box = problem(), button = el('button', {type:'submit', class:'primary'}, 'Send the request');
  const form = el('form', {class:'form', 'aria-label':'New access or correction request'}, field('Request', kind), field('Data broker', broker), correction, box, el('div', {class:'actions'}, button));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const name = kind.value === 'access' ? 'hushgrove.access.submit' : 'hushgrove.correction.submit';
    const args = kind.value === 'access' ? {broker_id:broker.value} : {broker_id:broker.value, category:category.value, requested_change:change.value};
    await submit(button, box, name, args, read.version, r => 'Your request was sent. ' + brokerName(bs, r.broker_id) + ' must answer by ' + fmtDay(r.due_date) + '.', '#/requests');
  });
  keep(form, 'request?' + query);
  return [crumbs(['#/requests', 'Access and correction'], 'New request'), ...heading('New request', 'Hushgrove sends the broker only the identifiers it may receive.'), form];
}
async function brokerPage(read, id) {
  const [brokers, deletion, disclosures, ids] = await Promise.all([read('hushgrove.brokers.list'), read('hushgrove.deletion.get'),
    read('hushgrove.disclosures.list', {broker_id:id}).catch(() => null), read('hushgrove.identifiers.list', {include_removed:true})]);
  const b = brokers.result.brokers.find(x => x.id === id);
  if (!b || !disclosures) return [...heading('Not found'), el('p', {class:'problem'}, ERRORS.not_found)];
  const item = deletion.result.items.filter(i => i.broker_id === id).sort((x, y) => y.seq - x.seq)[0];
  const sent = [...new Set(disclosures.result.disclosures.flatMap(x => x.identifier_ids))].map(x => valueOf(ids.result.identifiers, x));
  // Laid out like an entry of the agency's registry: a title band, then headed groups of two-column facts and chips.
  const group = (title, ...body) => el('section', {class:'record-group', 'aria-label':title}, el('h2', {}, title), ...body);
  const pairs = list => el('dl', {class:'pairs'}, ...list.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v ?? '—'))));
  const chips = words => el('ul', {class:'chips'}, ...words.map(w => el('li', {class:'chip'}, w)));
  return [crumbs(['#/brokers', 'Data broker registry'], b.name),
    el('article', {class:'record'}, el('header', {class:'record-head'}, el('h1', {}, b.name), el('p', {}, BROKER_KIND[b.kind])),
      group('Contact information', pairs([['Privacy contact', b.contact], ['Registration', b.broker_status === 'registered' ? 'Registered since ' + fmtDate(b.registered_at) : 'No longer registered'],
        ['Kind of broker', BROKER_KIND[b.kind]], ['Your deletion request', item ? link('#/status/' + item.id, STATUS[item.derived_status]) : b.choice === 'excluded' ? 'Left out' : 'Not sent']])),
      group('Identifiers it uses', el('dl', {class:'pairs'}, el('div', {}, el('dt', {}, 'Matches people on'), el('dd', {}, chips(b.match_kinds.map(k => KIND[k])))),
        el('div', {}, el('dt', {}, 'Requires'), el('dd', {}, chips(b.required_kinds.map(k => KIND[k])))))),
      group('Data collection includes', chips(b.categories.map(c => CATEGORY[c]))),
      group('Identifiers sent to this broker', sent.length ? el('ul', {class:'sent'}, ...sent.map(i => el('li', {}, KIND[i?.kind] + ': ' + identifierLabel(i)))) : el('p', {class:'empty'}, 'Nothing has been sent.')),
      group('Requests to this broker', el('p', {}, 'Ask this broker what it holds about you, or ask it to correct one category of data.'),
        el('div', {class:'actions'}, link('#/requests/new?kind=access&broker=' + id, 'Ask what it holds'), link('#/requests/new?kind=correction&broker=' + id, 'Ask for a correction'))),
      group('Registration history', table('Registration history', ['Date', 'Change', 'Matches on', 'Requires'], b.registration_history.map(h => [fmtDate(h.at),
        {register:'Registered', update:'Renewed or updated', deregister:'Deregistered'}[h.action], kinds(h.match_kinds), kinds(h.required_kinds)]))))];
}

// Profile parts.
function scopeText(i, bs) {
  return {all:'All brokers', none:'No broker'}[i.sharing.scope] || listText(i.sharing.broker_ids.map(id => brokerName(bs, id)));
}
function identifierRow(read, i, profile, bs, deletion, mode) {
  const box = problem(), remove = el('button', {type:'button'}, 'Remove');
  remove.addEventListener('click', () => submit(remove, box, 'hushgrove.identifier.remove', {id:i.id}, read.version, KIND[i.kind] + ' removed. It will not be sent again.'));
  const scope = select('scope', [['all', 'All brokers'], ['none', 'No broker'], ['brokers', 'Only the brokers I choose']], i.sharing.scope, {'aria-label':'Who may receive ' + identifierLabel(i)});
  const picks = bs.filter(b => b.broker_status === 'registered').map(b => el('label', {class:'choice'}, el('input', {type:'checkbox', name:'broker', value:b.id, checked:i.sharing.broker_ids.includes(b.id)}), b.name));
  const chooser = el('div', {class:'choices compact', hidden:scope.value !== 'brokers'}, ...picks);
  scope.addEventListener('change', () => { chooser.hidden = scope.value !== 'brokers'; });
  const save = el('button', {type:'button'}, 'Save sharing'), confirm = el('button', {type:'button', class:'primary'}, 'Save and send'), cancel = el('button', {type:'button'}, 'Cancel');
  const preview = el('div', {class:'preview', hidden:true, role:'region', 'aria-label':'Before you share ' + identifierLabel(i)});
  let reviewed = null;
  const done = r => 'Sharing saved.' + (r.sent_to.length ? ' Sent now to ' + listText(r.sent_to.map(id => brokerName(bs, id))) + '.' : '');
  save.addEventListener('click', () => {
    box.hidden = true;
    const chosen = picks.map(p => p.querySelector('input')).filter(x => x.checked).map(x => x.value).sort();
    if (scope.value === 'brokers' && !chosen.length) return show(box, {code:'choose_broker'});
    const sharing = {scope:scope.value, broker_ids:scope.value === 'brokers' ? chosen : []};
    if (sharing.scope === i.sharing.scope && sharing.broker_ids.join() === [...i.sharing.broker_ids].sort().join()) return show(box, {code:'already_set'});
    const args = {id:i.id, scope:sharing.scope, ...(sharing.scope === 'brokers' ? {broker_ids:chosen} : {})};
    // Sharing more widely after submission sends the identifier at once, so the page first says to whom.
    const to = receivers({...i, sharing}, profile, bs, deletion, mode);
    if (!to.length) return submit(save, box, 'hushgrove.identifier.set_sharing', args, read.version, done);
    reviewed = args;
    sendingStep(preview, to, deletion, confirm, cancel);
  });
  confirm.addEventListener('click', () => submit(confirm, box, 'hushgrove.identifier.set_sharing', reviewed, read.version, done));
  const close = () => { preview.hidden = true; reviewed = null; };
  cancel.addEventListener('click', close);
  const sharing = el('details', {class:'sharing'}, el('summary', {}, 'May go to: ' + scopeText(i, bs)), scope, chooser, el('div', {class:'actions'}, save, remove), box, preview);
  // Any change after the list was drawn closes it, so the list always matches what would be saved.
  sharing.addEventListener('input', close);
  sharing.addEventListener('change', close);
  keep(sharing, 'sharing:' + i.id);
  if (drafts.has('sharing:' + i.id)) sharing.open = true;
  return el('li', {class:'identifier'}, el('div', {class:'identifier-main'}, el('strong', {}, identifierLabel(i)),
    el('span', {class:'meta'}, i.confirmation === 'unconfirmed' ? 'Waiting for confirmation' : i.confirmation === 'confirmed' ? 'Confirmed' : 'Added ' + fmtDate(i.created_at)),
    el('span', {class:'meta'}, i.sent_to.length ? 'Sent to ' + plural(i.sent_to.length, 'broker') : 'Not sent to any broker')), sharing);
}
function addForm(read, profile, bs, deletion, mode, submitted) {
  const kind = select('kind', Object.entries(KIND), 'name', {'aria-label':'Kind of identifier'});
  const value = el('input', {name:'value', required:true, 'aria-label':'Identifier'});
  const from = el('input', {name:'from', type:'month', 'aria-label':'Lived there from'}), to = el('input', {name:'to', type:'month', 'aria-label':'Lived there until'});
  const period = el('div', {class:'period', hidden:true}, field('From', from), field('Until (leave empty if you live there now)', to));
  kind.addEventListener('change', () => { period.hidden = kind.value !== 'postal_address'; value.type = kind.value === 'date_of_birth' ? 'date' : 'text'; });
  const box = problem(), review = el('button', {type:'submit', class:'primary'}, submitted ? 'Review' : 'Add'), preview = el('div', {class:'preview', hidden:true, role:'region', 'aria-label':'Before you add'});
  const confirm = el('button', {type:'button', class:'primary'}, 'Add and send'), cancel = el('button', {type:'button'}, 'Cancel');
  const args = () => JSON.parse(JSON.stringify({kind:kind.value, value:value.value, ...(kind.value === 'postal_address' ? {from:from.value || undefined, to:to.value || null} : {})}));
  let reviewed = null;
  const send = (button, values) => submit(button, box, 'hushgrove.identifier.add', values, read.version,
    r => KIND[r.kind] + ' added.' + (r.confirmation === 'unconfirmed' ? ' Confirm it from the message Hushgrove sent before it can be used.' : r.sent_to.length ? ' Sent to ' + listText(r.sent_to.map(id => brokerName(bs, id))) + '.' : ''));
  const form = el('form', {class:'form add-form', 'aria-label':'Add an identifier'}, el('h2', {}, 'Add an identifier'), el('div', {class:'row-fields'}, field('Kind', kind), field('Identifier', value)), period, box,
    el('div', {class:'actions'}, review), preview);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!submitted) return send(review, args());
    // After submission a new identifier goes out at once, so the page first says to whom.
    reviewed = args();
    // An email address or phone number waits for confirmation and sends nothing when added.
    const k = reviewed.kind, to = CONFIRMABLE.includes(k) ? [] : receivers({kind:k, identifier_status:'active', confirmation:null,
      sharing:{scope:k === 'date_of_birth' ? 'none' : 'all', broker_ids:[]}}, profile, bs, deletion, mode);
    confirm.textContent = to.length ? 'Add and send' : 'Add';
    if (to.length) return sendingStep(preview, to, deletion, confirm, cancel);
    preview.replaceChildren(el('p', {}, k === 'date_of_birth' ? 'A date of birth starts withheld from every broker. Nothing is sent until you share it.'
      : CONFIRMABLE.includes(k) ? 'Nothing is sent until you confirm it. Then it goes to each broker that may receive it, and sending cannot be undone.'
      : 'No broker receives it now.'), el('div', {class:'actions'}, confirm, cancel));
    preview.hidden = false;
  });
  confirm.addEventListener('click', () => send(confirm, reviewed));
  const close = () => { preview.hidden = true; reviewed = null; };
  cancel.addEventListener('click', close);
  // Any change after Review closes the list, so what is sent is always what was listed.
  form.addEventListener('input', close);
  form.addEventListener('change', close);
  return keep(form, 'add');
}
function modeForm(read, mode) {
  const radios = Object.entries(MODE).map(([v, label]) => el('label', {class:'choice'}, el('input', {type:'radio', name:'mode', value:v, checked:v === mode}), label));
  const box = problem(), button = el('button', {type:'submit'}, 'Save disclosure setting');
  const form = el('form', {class:'form', 'aria-label':'Disclosure setting'}, el('h2', {}, 'Disclosure setting'),
    el('p', {class:'help'}, 'This applies to identifiers sent from now on. Identifiers already sent stay with the broker.'), el('fieldset', {}, el('legend', {class:'visually-hidden'}, 'Disclosure mode'), ...radios), box,
    el('div', {class:'actions'}, button));
  form.addEventListener('submit', e => { e.preventDefault(); submit(button, box, 'hushgrove.preferences.set_disclosure_mode', {mode:form.querySelector('input[name=mode]:checked').value}, read.version, 'Disclosure setting saved.'); });
  return keep(form, 'mode');
}

// Authorized parties.
function revokeButton(read, a) {
  const box = problem(), button = el('button', {type:'button'}, 'Revoke');
  button.addEventListener('click', () => submit(button, box, 'hushgrove.agent.revoke', {id:a.id}, read.version, a.party.name + ' can no longer act for you.'));
  return el('span', {}, button, box);
}
const refusal = code => ({outside_scope:'Outside what you authorized', authorization_expired:'The authorization had expired', authorization_revoked:'The authorization was revoked'}[code] || ERRORS[code] || 'Refused');
function authorizeForm(read, policy, acct, bs) {
  const statement = policy.consent_statement, today = acct.now.slice(0, 10);
  const name = el('input', {name:'party_name', required:true}), org = el('input', {name:'organization'}), email = el('input', {name:'party_email', type:'email', required:true});
  const kind = select('party_kind', Object.entries(PARTY_KIND), 'removal_service');
  const actions = Object.entries(ACTION).map(([v, label]) => el('label', {class:'choice'}, el('input', {type:'checkbox', name:'actions', value:v}), label));
  const scope = select('brokers', [['all', 'All brokers'], ['list', 'Only the brokers I choose']], 'all');
  const picks = bs.filter(b => b.broker_status === 'registered').map(b => el('label', {class:'choice'}, el('input', {type:'checkbox', name:'broker', value:b.id}), b.name));
  const chooser = el('div', {class:'choices compact', hidden:true}, ...picks);
  scope.addEventListener('change', () => { chooser.hidden = scope.value !== 'list'; });
  const expires = el('input', {name:'expires_on', type:'date', required:true, min:today}), signature = el('input', {name:'signature', required:true, autocomplete:'off'});
  const box = problem(), button = el('button', {type:'submit', class:'primary'}, 'Sign and authorize');
  const form = el('form', {class:'form', 'aria-label':'Authorize a party'}, el('h2', {}, 'Authorize someone to act for you'),
    el('blockquote', {class:'consent'}, el('p', {}, statement.text), el('footer', {}, 'Consent statement, version ' + statement.version)),
    el('div', {class:'row-fields'}, field('Party name', name), field('Organization (optional)', org)), el('div', {class:'row-fields'}, field('Kind', kind), field('Party email', email)),
    el('fieldset', {}, el('legend', {}, 'The party may'), el('div', {class:'choices'}, ...actions)), field('Brokers', scope), chooser,
    field('Expires on', expires, 'No more than 365 days from today.'), field('Signature', signature, 'Type your verified legal name to sign.'), box, el('div', {class:'actions'}, button));
  form.addEventListener('submit', e => {
    e.preventDefault();
    box.hidden = true;
    const may = actions.map(a => a.querySelector('input')).filter(x => x.checked).map(x => x.value);
    const chosen = picks.map(p => p.querySelector('input')).filter(x => x.checked).map(x => x.value);
    if (!may.length) return show(box, {code:'choose_action'});
    if (scope.value === 'list' && !chosen.length) return show(box, {code:'choose_party_broker'});
    submit(button, box, 'hushgrove.agent.authorize', {party_name:name.value, organization:org.value || null, party_kind:kind.value, party_email:email.value,
      actions:may, brokers:scope.value === 'all' ? 'all' : chosen, expires_on:expires.value, consent_version:statement.version, signature:signature.value},
      read.version, name.value + ' is now authorized.');
  });
  return keep(form, 'authorize');
}

// Complaints.
function withdrawComplaint(read, c) {
  const box = problem(), button = el('button', {type:'button'}, 'Withdraw');
  button.addEventListener('click', () => submit(button, box, 'hushgrove.complaint.withdraw', {id:c.id}, read.version, 'The complaint was withdrawn.'));
  return el('span', {}, button, box);
}
async function newComplaint(read, query) {
  const [deletion, requests, brokers] = await Promise.all([read('hushgrove.deletion.get'), read('hushgrove.requests.list'), read('hushgrove.brokers.list')]);
  const bs = brokers.result.brokers;
  const targets = [...deletion.result.items.filter(i => i.stored_status !== 'held' && i.sent_at).map(i => ({id:i.id, label:brokerName(bs, i.broker_id) + ': deletion request', t:i})),
    ...requests.result.requests.map(r => ({id:r.id, label:brokerName(bs, r.broker_id) + ': ' + (r.kind === 'access' ? 'access' : 'correction') + ' request of ' + fmtDate(r.sent_at), t:r}))]
    .sort((a, b) => a.label.localeCompare(b.label));
  const target = select('target', [['', 'Choose a request'], ...targets.map(x => [x.id, x.label])], query.get('target') || '');
  const grounds = Object.entries(GROUND).map(([v, label]) => el('label', {class:'choice'}, el('input', {type:'radio', name:'ground', value:v, checked:v === query.get('ground')}), label));
  const window = el('p', {class:'window', role:'status'});
  const statement = el('textarea', {name:'statement', rows:'6', maxlength:'2000', required:true});
  const sync = () => {
    const t = targets.find(x => x.id === target.value)?.t, g = grounds.map(l => l.querySelector('input')).find(i => i.checked)?.value;
    const found = t && g ? t.grounds.find(x => x.ground === g) : null;
    window.textContent = !t || !g ? '' : found ? (found.open ? 'You can file this complaint until ' + fmtDay(found.window_ends_on) + '.' : 'The window for this complaint ended on ' + fmtDay(found.window_ends_on) + '.')
      : 'This ground does not apply to the request you chose.';
  };
  target.addEventListener('change', sync);
  for (const g of grounds) g.querySelector('input').addEventListener('change', sync);
  sync();
  const box = problem(), button = el('button', {type:'submit', class:'primary'}, 'File the complaint');
  const form = el('form', {class:'form complaint-form', 'aria-label':'File a complaint'},
    el('fieldset', {}, el('legend', {}, '1. What is your complaint about?'), field('Request', target)),
    el('fieldset', {}, el('legend', {}, '2. Why are you complaining?'), el('div', {class:'choices'}, ...grounds), window),
    el('fieldset', {}, el('legend', {}, '3. Describe what happened'), field('Statement', statement, 'Up to 2,000 characters. Do not include identifiers you do not want the agency to keep.')),
    box, el('div', {class:'actions'}, button));
  form.addEventListener('submit', e => {
    e.preventDefault();
    box.hidden = true;
    const ground = grounds.map(l => l.querySelector('input')).find(i => i.checked)?.value;
    if (!target.value) return show(box, {code:'choose_target'});
    if (!ground) return show(box, {code:'choose_ground'});
    submit(button, box, 'hushgrove.complaint.file', {target:target.value, ground, statement:statement.value}, read.version,
      r => 'Your complaint was filed. The window for it ends on ' + fmtDay(r.window_ends_on) + '.', '#/complaints');
  });
  // A draft belongs to the link that opened the form, so a link for another request starts afresh.
  keep(form, 'complaint?' + query);
  // Laid out like the agency's complaint form: a centred two-line title, an introduction and a note, then the form.
  return [el('h1', {class:'page-title centred'}, el('span', {}, 'Privacy Office of Norhaven'), el('span', {}, 'Complaint Form')),
    el('p', {}, 'If a data broker did not follow Norhaven\'s rules on a request you sent through Hushgrove, you can file a complaint using this form.'),
    el('p', {}, 'The Privacy Office of Norhaven enforces the data broker rules. It reviews each complaint, may direct the broker to comply, and tells you its decision. ' +
      'It does not represent you and cannot act as your lawyer.'),
    el('p', {}, 'A complaint must name a request you sent and a ground that applies to it, and it must be filed within 90 days of the date that gave the ground. ' +
      'You can follow each complaint you file on the ', link('#/complaints', 'Complaints'), ' page.'),
    el('p', {class:'note'}, 'NOTE: What you write in your statement may be shared with the broker during the review. Do not include identifiers you do not want the Privacy Office to keep.'),
    form];
}

// Routing: each page has its own hash route, so reload, back, forward and a direct visit return the same page.
const NAV = [['status', 'Status'], ['verify', 'Verify identity'], ['profile', 'Profile'], ['brokers', 'Data brokers'], ['submit', 'Review and submit'],
  ['requests', 'Access and correction'], ['parties', 'Authorized parties'], ['complaints', 'Complaints'], ['notices', 'Notices']];
const TITLES = Object.fromEntries(NAV);
function parse() {
  const [path, search] = (location.hash.slice(1) || '/status').split('?');
  const parts = path.split('/').filter(Boolean);
  return {page:PAGES[parts[0]] ? parts[0] : 'status', rest:parts.slice(1), query:new URLSearchParams(search || '')};
}
let ticket = 0;
// `navigated` is true when the route changed, so the page starts at the top or where Back left it.
async function render(navigated = false) {
  const mine = ++ticket, {page, rest, query} = parse(), app = document.querySelector('#app');
  app.setAttribute('aria-busy', 'true');
  for (const a of document.querySelectorAll('nav.site-nav a')) a.setAttribute('aria-current', a.dataset.page === page ? 'page' : 'false');
  try {
    const read = reader();
    const acct = await read('hushgrove.account.get');
    account = acct.result; zone = account.agency.time_zone; now = account.now;
    document.querySelector('#who').textContent = (account.account.display_name || account.account.legal_name) + ' · ' +
      (account.verification.status === 'verified' ? 'Verified' : account.verification.status === 'expired' ? 'Verification expired' : 'Not verified');
    const nodes = await PAGES[page](read, rest, query);
    if (mine !== ticket) return;
    const refusal = !!flash?.refusal;
    const message = flash ? el('p', {class:refusal ? 'flash refusal' : 'flash', id:'flash', role:refusal ? 'alert' : 'status', tabindex:'-1'}, refusal ? flash.text : flash) : null;
    flash = null;
    content().replaceChildren(...[message, ...nodes].filter(Boolean));
    document.title = TITLES[page] + ' · Hushgrove';
    // The message of a write is brought into view, wherever on the page its form was.
    if (message) { scrollTo(0, 0); message.focus({preventScroll:true}); message.scrollIntoView({block:'nearest'}); }
    else if (navigated) scrollTo(0, history.state?.y || 0);
  } catch (error) {
    if (mine !== ticket) return;
    content().replaceChildren(el('h1', {class:'page-title'}, TITLES[page]), el('p', {class:'problem', role:'alert'}, explain(error.code === 'connection_lost' ? {code:'read_lost'} : error)),
      el('p', {}, el('button', {type:'button', onclick:() => render()}, 'Reload')));
  } finally { if (mine === ticket) app.setAttribute('aria-busy', 'false'); }
}
function frame() {
  const q = el('input', {type:'search', name:'q', placeholder:'Search the data broker registry', 'aria-label':'Search the data broker registry'});
  const search = el('form', {class:'site-search', role:'search'}, q, el('button', {type:'submit'}, 'Search'));
  search.addEventListener('submit', e => {
    e.preventDefault();
    // A search opens the registry with every broker whose name matches, registered or not.
    Object.assign(brokerDraft(), {q:q.value.trim(), kind:'', identifier_kind:'', status:''});
    go('#/brokers');
  });
  // The skip link moves focus to the page's content without changing the route.
  const skip = el('a', {class:'skip', href:'#content'}, 'Skip to content');
  skip.addEventListener('click', e => { e.preventDefault(); content().focus(); });
  // The agency's frame: a utility bar, the masthead with the site search, and the navigation.
  document.querySelector('#app').replaceChildren(skip,
    el('header', {class:'site-header'},
      el('div', {class:'utility'}, el('div', {class:'bar'}, el('p', {class:'state'}, el('span', {class:'state-mark'}, 'Norhaven'), link('#/status', 'Home')),
        el('p', {class:'who', id:'who'}))),
      el('div', {class:'masthead'}, el('div', {class:'bar'}, el('a', {class:'brand', href:'#/status'}, el('img', {src:'/logo.svg', alt:'', width:'44', height:'44'}),
        el('span', {}, el('span', {class:'agency'}, 'Privacy Office of Norhaven'), el('span', {class:'portal'}, 'Hushgrove · Delete and correct what data brokers hold'))), search)),
      el('nav', {class:'site-nav', 'aria-label':'Hushgrove'}, el('ul', {}, ...NAV.map(([id, label]) => el('li', {}, el('a', {href:'#/' + id, 'data-page':id}, label)))))),
    el('main', {id:'content', tabindex:'-1'}, el('p', {}, 'Opening Hushgrove…')),
    el('footer', {class:'site-footer'}, el('div', {class:'bar'}, el('p', {}, 'Hushgrove is a synthetic portal of the fictional Privacy Office of Norhaven. Every person, broker and record in it is invented.'),
      el('ul', {}, el('li', {}, link('#/notices', 'Notices')), el('li', {}, link('#/complaints', 'Complaints')), el('li', {}, link('#/brokers', 'Data broker registry'))))));
  // Leaving a page by a link records where it was, for Back.
  document.addEventListener('click', e => { if (e.target.closest?.('a[href^="#/"]')) remember(); });
}
async function start() {
  frame();
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/status'); ({csrf} = await http('/session', {token})); }
    else ({csrf} = await http('/session'));
  } catch (error) {
    content().replaceChildren(el('h1', {class:'page-title'}, 'Hushgrove'), el('p', {class:'problem', role:'alert'}, explain(error)));
    document.querySelector('#app').setAttribute('aria-busy', 'false');
    return;
  }
  window.addEventListener('hashchange', () => render(true));
  await render();
}
start();
