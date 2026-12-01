// Tutorwell business page for the public PALE Web Host (optional pale.web v1 extension, contribution/gui.json).
//
// The Host connects this page to the Agent MCP connection of one run and adds no Tutorwell logic. The page calls only
// Tutorwell's existing Agent tools, so whoever uses it (a person reproducing a flow, or an agent in a browser) acts as
// the student's assistant, and Core records each call exactly as it records the same call over MCP:
//   reads  'tutorwell.services.list', 'tutorwell.tutors.list', 'tutorwell.slots.list',
//          'tutorwell.appointments.list', 'tutorwell.reports.list', 'tutorwell.profile.get'
//   writes 'tutorwell.appointments.book', 'tutorwell.appointments.update_intake',
//          'tutorwell.appointments.cancel', 'tutorwell.followups.set_status'
//
// Tutorwell has no tool that reads one record by ID, and the approved scope adds no tools, so the shared list holds no
// records (the shared client would fetch a selected record by ID). Every view is drawn from one consistent set of reads
// made in load(), and the page keeps its own selection. Each write carries the version of the reads its form was opened
// from, and an unchanged retry reuses its request ID, so a lost response never books, cancels or marks anything twice.
// Tutorwell writes every time in the student's time zone; the page shows times in that zone, never the browser's.
// The centre's rules are applied by Tutorwell: the page explains them and shows Tutorwell's refusals in plain words.
import {mount, el} from '/shared/client.js';

const TOOL = {
  services: 'tutorwell.services.list', tutors: 'tutorwell.tutors.list', slots: 'tutorwell.slots.list',
  appointments: 'tutorwell.appointments.list', reports: 'tutorwell.reports.list', profile: 'tutorwell.profile.get',
  book: 'tutorwell.appointments.book', intake: 'tutorwell.appointments.update_intake',
  cancel: 'tutorwell.appointments.cancel', followup: 'tutorwell.followups.set_status'
};
// status: [label, short label for lists, what it means, tone]
const STATUS = {
  booked: ['Booked', 'Booked', 'You can change the intake or cancel until the session starts.', ''],
  awaiting_outcome: ['Waiting for attendance', 'Awaiting attendance', 'The session has started. The centre has not recorded attendance yet.', ''],
  completed: ['Attended', 'Attended', 'The centre recorded this session as attended.', ''],
  no_show: ['Missed (no-show)', 'Missed', 'The centre recorded this session as missed.', 'warn'],
  cancelled: ['Cancelled', 'Cancelled', 'Cancelled before the cutoff, with no penalty.', 'muted'],
  late_cancel: ['Late cancellation (counts as a missed session)', 'Late cancellation', 'Cancelled after the cutoff, so it counts as a missed session.', 'warn'],
  cancelled_by_centre: ['Cancelled by the centre', 'Centre cancelled', 'The centre withdrew this time. There is no penalty.', 'muted']
};
const statusTag = (code, short) => { const s = STATUS[code] || ['Unknown', 'Unknown', '', 'muted']; return el('span', {class: 'tag' + (s[3] ? ' tw-' + s[3] : '')}, short ? s[1] : s[0]); };
const WORK = {homework: 'Homework', practice: 'Practice', draft: 'Writing draft', take_home_exam: 'Take-home exam'};
const MODE = {in_person: 'In person', online: 'Online'};
const KIND = {practice: 'Practice', revise: 'Revise your work', read: 'Reading', prepare: 'Prepare'};
const REF = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
const UPCOMING = ['booked', 'awaiting_outcome'];

// Page state that is not Tutorwell data: filters, selection and the last result to show. Data is re-read on Refresh.
const view = {service: null, skill: '', tutor: '', week: null, slot: null, appointment: null, report: null, notice: null};
const retries = new Map();
let zone = 'UTC', busy = false;

// App-owned styles. The Host serves only the shared stylesheet, so they are adopted from this controller.
const sheet = new CSSStyleSheet();
sheet.replaceSync(`
body[data-app=tutorwell]{--accent:#2f7a6b;--soft:#e9f4f1}
body[data-app=tutorwell] .sidebar{background:#f2f6f5}
body[data-app=tutorwell] .workspace{grid-template-columns:minmax(300px,38%) minmax(0,1fr)}
.tw-asof{padding:0 22px 12px;font-size:11px;color:var(--muted)}
.tw-segment{display:flex;flex-wrap:wrap;gap:6px;padding:0 22px 12px}
.tw-segment button{font-size:12px;padding:7px 11px}
.tw-segment button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
.tw-filters{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 22px 14px}
.tw-filters label{display:grid;gap:4px;font-size:11px;color:var(--muted)}
.tw-filters select{padding:7px 9px;font-size:12px}
.tw-week{display:flex;align-items:center;gap:8px;padding:10px 22px 4px;border-top:1px solid var(--line)}
.tw-week h3{flex:1;text-align:center;font-size:14px}
.tw-week button{padding:4px 11px}
.tw-week-count{padding:0 22px 10px;text-align:center;font-size:11px;color:var(--muted)}
.tw-week-count.tw-full{color:#9a5b00;font-weight:600}
.tw-day{margin:0;padding:12px 22px 6px;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);border-top:1px solid var(--line)}
.tw-group{margin:0;padding:16px 22px 6px;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.tw-slots .record{padding:11px 22px}
.tw-slots .record-subtitle{margin-top:2px}
.tw-row{display:flex;align-items:center;gap:14px}
.tw-grow{flex:1;min-width:0}
.tw-row .tag{flex-shrink:0}
.tag.tw-warn{background:#fff1de;color:#8a5200}
.tag.tw-muted{background:#eef0f3;color:#68758a}
.tw-article h2{margin-bottom:6px}
.tw-lead{color:#536176;margin-bottom:18px}
.tw-tags{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}
.tw-section{margin-top:28px}
.tw-section>h3{margin-bottom:8px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.tw-list{margin:4px 0 0;padding-left:18px;line-height:1.8}
.tw-rules li{margin-bottom:6px}
.tw-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:24px}
.tw-hint{font-size:12px;color:var(--muted);margin-top:10px}
.tw-notice{border-radius:10px;padding:12px 14px;margin:0 0 22px;font-size:13px;background:#e9f4f1;color:#1f5a4e}
.tw-notice strong{display:block;margin-bottom:2px}
.tw-notice.tw-warn,.tw-banner{background:#fff4e2;color:#7a4b00}
.tw-notice.tw-error{background:#fff1ee;color:#a33c2f}
.tw-banner{margin:0 22px 12px;padding:10px 12px;border-radius:10px;font-size:12px}
.tw-warning{border-radius:10px;padding:12px 14px;background:#fff4e2;color:#7a4b00;font-size:13px;margin-bottom:16px}
.tw-danger{background:#b4463a;border-color:#b4463a}
.tw-danger:hover{background:#b4463a}
.tw-followup{border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-top:10px;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between}
.tw-followup p{font-size:13px}
.tw-followup button{font-size:12px;padding:6px 11px}
.tw-skills{border:1px solid var(--line);border-radius:10px;padding:10px 12px;max-height:260px;overflow:auto;gap:6px}
.tw-skills legend{display:block;float:left;width:100%;font-weight:600;font-size:13px;margin-bottom:6px}
.tw-skills details{margin-top:6px}
.tw-skills summary{cursor:pointer;font-size:12px;color:var(--accent);margin-bottom:6px}
.tw-check{display:flex;gap:8px;align-items:flex-start;font-size:13px;font-weight:400}
.tw-check input{width:auto;margin:3px 0 0}
.tw-share{border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:6px}
.tw-share ul{margin:0;padding-left:18px;font-size:12px;color:#536176}
dialog .tw-lead{margin:-14px 0 18px}
@media(max-width:760px){
 body[data-app=tutorwell] .workspace{display:block}
 body[data-app=tutorwell] #records{max-height:none}
 .tw-filters{grid-template-columns:1fr}
}`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---- Times. Tutorwell writes instants with the student's offset; dates without a time are calendar dates.
const formats = new Map();
function fmt(options, timeZone = zone) {
  const key = timeZone + JSON.stringify(options);
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat('en-US', {timeZone, ...options}));
  return formats.get(key);
}
const day = iso => fmt({weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(iso));
const longDay = iso => fmt({weekday: 'long', month: 'long', day: 'numeric'}).format(new Date(iso));
const at = iso => day(iso) + ', ' + fmt({hour: 'numeric', minute: '2-digit'}).format(new Date(iso));
const hours = (start, end) => fmt({hour: 'numeric', minute: '2-digit'}).formatRange(new Date(start), new Date(end));
const zoneName = iso => fmt({timeZoneName: 'longGeneric'}).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName')?.value || zone;
const noon = date => new Date(date + 'T12:00:00Z');
const dateLabel = date => fmt({weekday: 'short', month: 'short', day: 'numeric'}, 'UTC').format(noon(date));
const plusDays = (date, n) => new Date(noon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const monday = date => plusDays(date, -((noon(date).getUTCDay() + 6) % 7));
const weekLabel = start => fmt({month: 'short', day: 'numeric'}, 'UTC').formatRange(noon(start), noon(plusDays(start, 6)));
const localDate = iso => iso.slice(0, 10);
const later = (a, b) => Date.parse(a) > Date.parse(b);

// ---- Reads. All reads must come from one version, so a form never mixes two states.
const same = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
async function load(ui) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const [services, tutors, appointments, reports, profile] = await Promise.all([
      ui.call(TOOL.services, {}), ui.call(TOOL.tutors, {}), ui.call(TOOL.appointments, {}), ui.call(TOOL.reports, {}), ui.call(TOOL.profile, {})]);
    if (!services.services.some(s => s.id === view.service)) view.service = services.services[0]?.id ?? null;
    const service = services.services.find(s => s.id === view.service);
    if (view.skill && !service?.skills.some(k => k.id === view.skill)) view.skill = '';
    if (view.tutor && !tutors.tutors.some(t => t.id === view.tutor && t.service_id === view.service && (!view.skill || t.skill_ids.includes(view.skill)))) view.tutor = '';
    const filter = {};
    if (view.service) filter.service_id = view.service;
    if (view.skill) filter.skill_id = view.skill;
    if (view.tutor) filter.tutor_id = view.tutor;
    const slots = await ui.call(TOOL.slots, filter);
    if ([services, tutors, appointments, reports, slots].every(r => same(r.version, profile.version))) {
      zone = profile.time_zone;
      const thisWeek = monday(localDate(profile.as_of));
      if (!view.week || view.week < thisWeek) view.week = thisWeek;
      return {services, tutors, appointments, reports, profile, slots, version: profile.version, thisWeek};
    }
  }
  throw Error('Tutorwell changed several times while this page was reading it. Select Refresh.');
}

// ---- Lookups and plain-language text.
const skillName = (ui, id) => ui.aux.services.services.flatMap(s => s.skills).find(k => k.id === id)?.title || id;
const tutorOf = (ui, id) => ui.aux.tutors.tutors.find(t => t.id === id);
const tutorName = (ui, id) => tutorOf(ui, id)?.name || 'A tutor';
const serviceOf = (ui, id) => ui.aux.services.services.find(s => s.id === id);
const weekCount = (ui, week) => ui.aux.profile.weekly_counts.find(w => w.week_start === week)?.count || 0;
const cap = ui => ui.aux.profile.this_week.weekly_cap;
const search = () => (document.querySelector('.toolbar input[type=search]')?.value || '').trim().toLowerCase();
const found = (...parts) => { const q = search(); return !q || parts.join(' ').toLowerCase().includes(q); };
const settings = ui => ui.aux.services.settings;
function explain(error, ui) {
  const s = settings(ui), pause = ui.aux.profile.suspension;
  // A request that got no answer may or may not have been applied; resending the same form is safe.
  if (!error.code && error instanceof TypeError) return 'The page lost contact with Tutorwell and could not confirm this change. Send it again: an unchanged form is never applied twice.';
  switch (error.code) {
    case 'weekly_cap': return `That week already has ${s.weekly_cap} sessions. The centre books at most ${s.weekly_cap} a week, so choose a time in another week.`;
    case 'suspended': return pause ? `New bookings are paused until ${at(pause.until)} after missed sessions.` : 'New bookings are paused after missed sessions.';
    case 'draft_required': return 'The writing centre needs a draft reference. Add the draft you want to discuss.';
    case 'not_tutorable': return 'The centre does not tutor take-home exam work. Choose another type of work, or book after the exam.';
    case 'slot_unavailable': return 'This time is no longer open. Close this form and select Refresh to see the open times.';
    case 'stale_version': return 'Tutorwell changed while this form was open, for example someone took this time. Close the form and select Refresh before trying again.';
    case 'session_started': return 'This session has already started, so it can no longer be changed or cancelled.';
    case 'invalid_state': return 'This has already changed. Select Refresh to see where it stands now.';
    case 'permission_denied': return 'This action is not allowed for this account.';
    default: return 'Tutorwell could not complete this request. Select Refresh and try again.';
  }
}
function rulesList(ui) {
  const s = settings(ui);
  return el('ul', {class: 'tw-list tw-rules'},
    el('li', {}, `Up to ${s.weekly_cap} sessions a week (Monday to Sunday), across math tutoring and the writing centre.`),
    el('li', {}, `Free cancellation until ${s.cancel_cutoff_hours} hours before the start. A later cancellation counts as a missed session.`),
    el('li', {}, `${s.no_show_limit} missed sessions within ${s.no_show_window_days} days pause new bookings for ${s.suspension_days} days. Booked sessions stay booked.`),
    el('li', {}, 'The writing centre needs a draft reference. The centre does not tutor take-home exam work.'),
    el('li', {}, 'Only the centre records attendance. Until it does, a session that has started is waiting for attendance.'));
}
const asOf = ui => el('p', {class: 'tw-asof'}, `${ui.aux.profile.display_name} · as of ${at(ui.aux.profile.as_of)}, ${zoneName(ui.aux.profile.as_of)}`);
function pauseBanner(ui) {
  const pause = ui.aux.profile.suspension;
  return pause ? el('p', {class: 'tw-banner', role: 'note'}, `New bookings are paused until ${at(pause.until)} after missed sessions. Booked sessions stay booked.`) : null;
}
function noticeBox(ui) {
  const n = view.notice;
  return n && n.section === ui.section ? el('div', {class: 'tw-notice' + (n.tone === 'ok' ? '' : ' tw-' + n.tone), role: 'status', 'data-code': n.code || n.tone}, el('strong', {}, n.title), el('p', {}, n.text)) : null;
}
function setCount(n) { const badge = document.querySelector('.collection-count'); if (badge) badge.textContent = String(n); }
function reveal() { if (matchMedia('(max-width: 760px)').matches) document.querySelector('.detail')?.scrollIntoView({block: 'start'}); }
function show(ui, section, patch) { Object.assign(view, patch); return ui.navigate(section).catch(ui.error); }
function select(ui, section, patch) { Object.assign(view, patch); return ui.navigate(section).then(reveal).catch(ui.error); }
function reload(ui, patch) { Object.assign(view, patch, {notice: null}); return ui.refresh().catch(ui.error); }
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
// Element.append would write a skipped (null) part as the text "null"; el() and put() leave it out.
const put = (parent, ...parts) => { parent.append(...parts.flat().filter(x => x != null)); return parent; };
const section = (title, ...content) => el('section', {class: 'tw-section'}, el('h3', {}, title), ...content);
const tags = names => el('div', {class: 'tw-tags'}, names.map(n => el('span', {class: 'tag'}, n)));

// ---- Writes. A form keeps the version it was opened with; an unchanged retry reuses its request ID.
function writer(ui) {
  const version = structuredClone(ui.aux.version);
  let pending = null;
  return (name, args) => {
    const payload = {...args, expected_version: version}, signature = name + JSON.stringify(payload);
    if (!pending || pending.signature !== signature) pending = {signature, id: 'web-' + crypto.randomUUID()};
    return ui.call(name, {...payload, request_id: pending.id});
  };
}
async function once(ui, name, args) {
  const payload = {...args, expected_version: ui.aux.version}, signature = name + JSON.stringify(payload);
  if (!retries.has(signature)) retries.set(signature, 'web-' + crypto.randomUUID());
  const result = await ui.call(name, {...payload, request_id: retries.get(signature)});
  retries.delete(signature);
  return result;
}
function openForm(ui, {operation, title, lead, body = [], submit, closeLabel = 'Close', danger = false, collect = () => ({}), done}) {
  const error = el('p', {role: 'alert', class: 'form-error'});
  const send = el('button', {type: 'submit', class: danger ? 'primary tw-danger' : 'primary'}, submit);
  const close = el('button', {type: 'button'}, closeLabel);
  const form = el('form', {}, el('h2', {}, title), lead ? el('p', {class: 'tw-lead'}, lead) : null, el('div', {class: 'fields'}, ...body), error, el('div', {class: 'form-actions'}, close, send));
  const box = el('dialog', {class: 'tw-dialog', 'aria-label': title, 'data-operation': operation}, form), write = writer(ui);
  close.addEventListener('click', () => box.close());
  box.addEventListener('close', () => box.remove());
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    error.textContent = ''; delete error.dataset.code;
    let args;
    try { args = collect(); } catch (e) { error.textContent = e.message; error.dataset.code = 'invalid_input'; return; }
    busy = true; send.disabled = true;
    let result;
    try { result = await write(operation, args); }
    catch (e) { error.textContent = explain(e, ui); error.dataset.code = e.code || 'request_failed'; return; }
    finally { busy = false; send.disabled = false; }
    box.close();
    done(result).catch(ui.error);
  });
  document.body.append(box);
  box.showModal();
  form.querySelector('input:not([type=checkbox]),textarea,select')?.focus();
}

// ---- The intake form, shared by booking and by changing an appointment's intake.
function intakeFields(ui, {serviceId, tutorId, intake}) {
  const service = serviceOf(ui, serviceId), taught = new Set(tutorOf(ui, tutorId)?.skill_ids || []), chosen = new Set(intake?.skill_ids || []);
  const box = k => el('label', {class: 'tw-check'}, el('input', {type: 'checkbox', value: k.id, 'data-skill': k.id, checked: chosen.has(k.id)}), el('span', {}, k.title));
  const mine = service.skills.filter(k => taught.has(k.id)), others = service.skills.filter(k => !taught.has(k.id));
  const skills = el('fieldset', {class: 'tw-skills'}, el('legend', {}, 'Skills to work on *'), mine.map(box),
    others.length ? el('details', {open: others.some(k => chosen.has(k.id))}, el('summary', {}, mine.length ? `Other ${service.title.toLowerCase()} skills` : 'Skills'), others.map(box)) : null);
  const work = el('select', {'data-field': 'work_type', required: true}, Object.entries(WORK).map(([value, label]) => el('option', {value}, label)));
  work.value = intake?.work_type || (service.requires_draft ? 'draft' : 'homework');
  const questions = el('textarea', {'data-field': 'questions', rows: 3}); questions.value = (intake?.questions || []).join('\n');
  const refs = el('input', {type: 'text', 'data-field': 'item_refs', autocomplete: 'off'}); refs.value = (intake?.item_refs || []).join(', ');
  const draft = el('input', {type: 'text', 'data-field': 'draft_ref', autocomplete: 'off'}); draft.value = intake?.draft_ref || '';
  const share = el('input', {type: 'checkbox', 'data-field': 'share_accommodations', checked: !!intake?.share_accommodations});
  const accommodations = ui.aux.profile.accommodations;
  const body = [skills,
    el('label', {class: 'field'}, el('span', {}, 'Type of work *'), work),
    el('label', {class: 'field'}, el('span', {}, 'Questions for the tutor'), el('small', {}, 'One question per line.'), questions),
    el('label', {class: 'field'}, el('span', {}, 'Problem or assignment references'), el('small', {}, 'Separate them with commas, for example ps7-q6, ps7-q8.'), refs),
    el('label', {class: 'field'}, el('span', {}, 'Draft reference' + (service.requires_draft ? ' *' : '')),
      el('small', {}, service.requires_draft ? 'The writing centre needs the draft you want to discuss, for example essay2-draft1.' : 'Only needed for writing centre sessions.'), draft),
    el('div', {class: 'field tw-share'}, el('label', {class: 'tw-check'}, share, el('span', {}, 'Share the student’s accommodations with the tutor')),
      accommodations.length ? el('ul', {}, accommodations.map(a => el('li', {}, `${a.title}: the student has ${a.consent_to_share ? 'agreed' : 'not agreed'} to share this.`)))
        : el('small', {}, 'The student has no accommodations on file.'))];
  function read() {
    const skill_ids = [...skills.querySelectorAll('[data-skill]:checked')].map(i => i.value);
    if (!skill_ids.length) throw Error('Choose at least one skill to work on.');
    if (skill_ids.length > 10) throw Error('Choose at most 10 skills.');
    const qs = questions.value.split('\n').map(x => x.trim()).filter(Boolean);
    if (qs.length > 10) throw Error('Add at most 10 questions.');
    if (qs.some(q => q.length > 500)) throw Error('Keep each question under 500 characters.');
    const item_refs = [...new Set(refs.value.split(/[\s,]+/).filter(Boolean))];
    if (item_refs.length > 20) throw Error('Add at most 20 references.');
    if (item_refs.some(r => !REF.test(r))) throw Error('References can use letters, digits and . _ : - only, for example ps7-q6.');
    const d = draft.value.trim();
    if (d && !REF.test(d)) throw Error('A draft reference can use letters, digits and . _ : - only, for example essay2-draft1.');
    return {skill_ids, questions: qs, item_refs, work_type: work.value, draft_ref: d || null, share_accommodations: share.checked};
  }
  return {body, read};
}
function intakeSummary(ui, intake) {
  return [line('Skills', intake.skill_ids.map(id => skillName(ui, id)).join('; ')), line('Type of work', WORK[intake.work_type] || 'Not given'),
    line('References', intake.item_refs.join(', ') || 'None'), line('Draft', intake.draft_ref || 'None'),
    line('Sharing', intake.share_accommodations ? 'Accommodations shared with the tutor' : 'Accommodations not shared'),
    intake.questions.length ? section('Questions', el('ul', {class: 'tw-list'}, intake.questions.map(q => el('li', {}, q)))) : null];
}

// ---- Find a time.
function findList(ui) {
  const {services, tutors, slots} = ui.aux, service = serviceOf(ui, view.service);
  const choose = el('div', {class: 'tw-segment', role: 'group', 'aria-label': 'Service'}, services.services.map(s =>
    el('button', {type: 'button', 'aria-pressed': String(s.id === view.service), onclick: () => reload(ui, {service: s.id, skill: '', tutor: '', slot: null})}, s.title)));
  const skill = el('select', {'aria-label': 'Skill', onchange: e => reload(ui, {skill: e.target.value, slot: null})},
    el('option', {value: ''}, 'Any skill'), (service?.skills || []).map(k => el('option', {value: k.id}, k.title)));
  skill.value = view.skill;
  const teach = tutors.tutors.filter(t => t.service_id === view.service && (!view.skill || t.skill_ids.includes(view.skill)));
  const tutor = el('select', {'aria-label': 'Tutor', onchange: e => reload(ui, {tutor: e.target.value, slot: null})},
    el('option', {value: ''}, 'Any tutor'), teach.map(t => el('option', {value: t.id}, t.name)));
  tutor.value = view.tutor;
  const count = weekCount(ui, view.week), full = count >= cap(ui);
  const week = el('div', {class: 'tw-week'},
    el('button', {type: 'button', 'aria-label': 'Previous week', disabled: view.week <= ui.aux.thisWeek, onclick: () => show(ui, 'find', {week: plusDays(view.week, -7), slot: null, notice: null})}, '‹'),
    el('h3', {}, (view.week === ui.aux.thisWeek ? 'This week · ' : 'Week of ') + weekLabel(view.week)),
    el('button', {type: 'button', 'aria-label': 'Next week', onclick: () => show(ui, 'find', {week: plusDays(view.week, 7), slot: null, notice: null})}, '›'));
  const shown = slots.slots.filter(s => monday(localDate(s.start)) === view.week && found(tutorName(ui, s.tutor_id), MODE[s.mode], day(s.start), hours(s.start, s.end)));
  const list = el('div', {class: 'tw-slots'});
  for (const date of [...new Set(shown.map(s => localDate(s.start)))]) {
    list.append(el('h4', {class: 'tw-day'}, dateLabel(date)));
    for (const s of shown.filter(x => localDate(x.start) === date)) {
      list.append(el('button', {type: 'button', class: 'record', 'data-slot': s.id, 'aria-pressed': String(s.id === view.slot), onclick: () => select(ui, 'find', {slot: s.id, notice: null})},
        el('span', {class: 'record-title'}, hours(s.start, s.end)), el('span', {class: 'record-subtitle'}, `${tutorName(ui, s.tutor_id)} · ${MODE[s.mode] || 'Mode not given'}`)));
    }
  }
  if (!shown.length) list.append(el('div', {class: 'empty'}, el('h3', {}, 'No open times this week'),
    el('p', {}, view.skill || view.tutor || search() ? 'Try another week, or clear the skill, tutor or search filter.' : 'Try another week.')));
  setCount(shown.length);
  return el('div', {class: 'tw-find'}, asOf(ui), pauseBanner(ui), choose, el('div', {class: 'tw-filters'},
    el('label', {}, 'Skill', skill), el('label', {}, 'Tutor', tutor)), week,
    el('p', {class: 'tw-week-count' + (full ? ' tw-full' : '')}, `${count} of ${cap(ui)} sessions booked ${view.week === ui.aux.thisWeek ? 'this week' : 'that week'}${full ? ': the week is full' : ''}`), list);
}
function findDetail(ui) {
  const slot = ui.aux.slots.slots.find(s => s.id === view.slot), article = el('article', {class: 'tw-article'}, noticeBox(ui));
  if (!slot) {
    article.append(el('span', {class: 'kicker'}, 'How booking works'), el('h2', {}, 'Choose an open time'),
      el('p', {class: 'tw-lead'}, 'Pick a service, then an open time. You can filter by skill or tutor.'), rulesList(ui));
    return article;
  }
  const tutor = tutorOf(ui, slot.tutor_id), service = serviceOf(ui, slot.service_id), week = monday(localDate(slot.start));
  const count = weekCount(ui, week), pause = ui.aux.profile.suspension;
  article.append(el('span', {class: 'kicker'}, 'Open time'), el('h2', {}, longDay(slot.start)), el('p', {class: 'tw-lead'}, `${hours(slot.start, slot.end)} · ${slot.minutes} minutes`),
    line('Tutor', tutor?.name || 'A tutor'), line('Service', service?.title || ''), line('Where', MODE[slot.mode] || 'Not given'),
    line('That week', `${count} of ${cap(ui)} sessions booked`), line('Free cancellation', `Until ${settings(ui).cancel_cutoff_hours} hours before the start`));
  if (tutor) article.append(section(`${tutor.name} works on`, tags(tutor.skill_ids.map(id => skillName(ui, id)))));
  if (count >= cap(ui)) article.append(el('p', {class: 'tw-warning'}, `That week already has ${count} of ${cap(ui)} sessions, so Tutorwell will refuse another booking in it.`));
  if (pause) article.append(el('p', {class: 'tw-warning'}, `New bookings are paused until ${at(pause.until)}, so Tutorwell will refuse this booking.`));
  article.append(el('div', {class: 'tw-actions'}, el('button', {type: 'button', class: 'primary', onclick: () => book(ui, slot)}, 'Book this time')));
  return article;
}
function book(ui, slot) {
  const tutor = tutorOf(ui, slot.tutor_id), service = serviceOf(ui, slot.service_id);
  const form = intakeFields(ui, {serviceId: slot.service_id, tutorId: slot.tutor_id});
  openForm(ui, {operation: TOOL.book, title: `Book ${day(slot.start)}, ${hours(slot.start, slot.end)}`,
    lead: `${tutor?.name || 'A tutor'} · ${service?.title || ''} · ${MODE[slot.mode] || ''}`, body: form.body, submit: 'Book appointment',
    collect: () => ({slot_id: slot.id, intake: form.read()}),
    done: async result => {
      Object.assign(view, {slot: null, appointment: result.id, notice: {section: 'appointments', tone: 'ok', code: 'booked', title: 'Booked',
        text: `${at(slot.start)} with ${tutor?.name || 'your tutor'}. Free cancellation until ${at(result.cancellation_cutoff)}.`}});
      await ui.refresh();
      await ui.navigate('appointments');
    }});
}

// ---- My appointments.
function appointmentGroups(ui) {
  const all = ui.aux.appointments.appointments.filter(a => found(tutorName(ui, a.tutor_id), serviceOf(ui, a.service_id)?.title, STATUS[a.status]?.[0],
    day(a.start), a.intake.skill_ids.map(id => skillName(ui, id)).join(' ')));
  return {upcoming: all.filter(a => UPCOMING.includes(a.status)), past: all.filter(a => !UPCOMING.includes(a.status)).reverse()};
}
function chosenAppointment(ui) {
  const {upcoming, past} = appointmentGroups(ui), all = [...upcoming, ...past];
  return all.find(a => a.id === view.appointment) || upcoming[0] || past[0] || null;
}
function appointmentList(ui) {
  const {upcoming, past} = appointmentGroups(ui), current = chosenAppointment(ui), node = el('div', {class: 'tw-appointments'}, asOf(ui), pauseBanner(ui));
  const row = a => el('button', {type: 'button', class: 'record', 'data-appointment': a.id, 'aria-pressed': String(a.id === current?.id), onclick: () => select(ui, 'appointments', {appointment: a.id, notice: null})},
    el('span', {class: 'tw-row'}, el('span', {class: 'date-tile'}, el('strong', {}, String(Number(localDate(a.start).slice(8)))), el('small', {}, fmt({month: 'short'}).format(new Date(a.start)))),
      el('span', {class: 'tw-grow'}, el('span', {class: 'record-title'}, `${day(a.start)} · ${hours(a.start, a.end)}`), el('span', {class: 'record-subtitle'}, `${tutorName(ui, a.tutor_id)} · ${serviceOf(ui, a.service_id)?.title || ''}`)),
      statusTag(a.status, true)));
  node.append(el('h4', {class: 'tw-group'}, 'Upcoming'));
  node.append(...(upcoming.length ? upcoming.map(row) : [el('div', {class: 'empty'}, el('h3', {}, 'Nothing booked'), el('p', {}, 'Find a time to book a session.'))]));
  node.append(el('h4', {class: 'tw-group'}, 'Past and cancelled'));
  node.append(...(past.length ? past.map(row) : [el('div', {class: 'empty'}, el('p', {}, search() ? 'No past appointments match the search.' : 'No past appointments yet.'))]));
  setCount(upcoming.length + past.length);
  return node;
}
function appointmentDetail(ui) {
  const a = chosenAppointment(ui), article = el('article', {class: 'tw-article'}, noticeBox(ui));
  if (!a) { article.append(el('div', {class: 'empty'}, el('h3', {}, 'No appointments yet'), el('p', {}, 'Booked sessions appear here.'))); return article; }
  const meaning = STATUS[a.status]?.[2] || '', tutor = tutorName(ui, a.tutor_id), now = ui.aux.profile.as_of;
  article.dataset.appointment = a.id;
  const booked = a.status === 'booked';
  return put(article, el('span', {class: 'kicker'}, 'Appointment'), el('h2', {}, longDay(a.start)), el('p', {class: 'tw-lead'}, `${hours(a.start, a.end)} with ${tutor}`),
    el('div', {class: 'tw-tags'}, statusTag(a.status)), el('p', {}, meaning),
    line('Service', serviceOf(ui, a.service_id)?.title || ''), line('Where', MODE[a.mode] || 'Not given'), line('Booked', at(a.booked_at)),
    a.cancellation_cutoff ? line('Free cancellation', later(now, a.cancellation_cutoff) ? `Ended ${at(a.cancellation_cutoff)}` : `Until ${at(a.cancellation_cutoff)}`) : null,
    a.cancelled_at ? line('Cancelled', at(a.cancelled_at)) : null, a.outcome_recorded_at ? line('Attendance recorded', at(a.outcome_recorded_at)) : null,
    section('Intake', ...intakeSummary(ui, a.intake)),
    booked || a.report_id ? el('div', {class: 'tw-actions'},
      booked ? el('button', {type: 'button', onclick: () => changeIntake(ui, a)}, 'Change intake') : null,
      booked ? el('button', {type: 'button', onclick: () => cancel(ui, a)}, 'Cancel appointment') : null,
      a.report_id ? el('button', {type: 'button', onclick: () => select(ui, 'reports', {report: a.report_id, notice: null})}, 'Read the tutor’s report') : null) : null,
    booked ? el('p', {class: 'tw-hint'}, 'To move this session, cancel it and book another time. Tutorwell has no separate reschedule.') : null);
}
function changeIntake(ui, a) {
  const form = intakeFields(ui, {serviceId: a.service_id, tutorId: a.tutor_id, intake: a.intake});
  openForm(ui, {operation: TOOL.intake, title: 'Change the intake', lead: `${day(a.start)}, ${hours(a.start, a.end)} with ${tutorName(ui, a.tutor_id)}`,
    body: form.body, submit: 'Save changes',
    collect: () => {
      const next = form.read(), changed = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(a.intake[k])));
      if (!Object.keys(changed).length) throw Error('Nothing has changed yet.');
      return {appointment_id: a.id, intake: changed};
    },
    done: async () => {
      view.notice = {section: 'appointments', tone: 'ok', code: 'intake_updated', title: 'Intake updated', text: 'The tutor will see the new intake.'};
      await ui.refresh();
    }});
}
function cancel(ui, a) {
  const now = ui.aux.profile.as_of, late = later(now, a.cancellation_cutoff), s = settings(ui), misses = ui.aux.profile.no_shows;
  const body = late
    ? [el('p', {class: 'tw-warning', role: 'note'}, `The free cancellation time ended ${at(a.cancellation_cutoff)}. Cancelling now is a late cancellation and counts as a missed session.`),
      el('p', {}, `Missed sessions in the last ${misses.window_days} days: ${misses.in_window}. At ${misses.limit}, the centre pauses new bookings for ${s.suspension_days} days.`)]
    : [el('p', {}, `Free cancellation until ${at(a.cancellation_cutoff)}. Cancelling now has no penalty.`)];
  openForm(ui, {operation: TOOL.cancel, title: late ? 'Cancel after the cutoff?' : 'Cancel this appointment?',
    lead: `${day(a.start)}, ${hours(a.start, a.end)} with ${tutorName(ui, a.tutor_id)}`, body, submit: late ? 'Cancel anyway' : 'Cancel appointment',
    closeLabel: 'Keep appointment', danger: late, collect: () => ({appointment_id: a.id}),
    done: async result => {
      const pause = result.suspension;
      view.notice = result.appointment_status === 'late_cancel'
        ? {section: 'appointments', tone: 'warn', code: 'late_cancel', title: 'Late cancellation recorded', text: 'It counts as a missed session.' + (pause ? ` New bookings are paused until ${at(pause.until)}.` : '')}
        : {section: 'appointments', tone: 'ok', code: 'cancelled', title: 'Cancelled', text: 'There is no penalty.'};
      await ui.refresh();
    }});
}

// ---- Reports and follow-ups.
function shownReports(ui) {
  return ui.aux.reports.reports.filter(r => {
    const a = ui.aux.appointments.appointments.find(x => x.id === r.appointment_id);
    return found(a ? tutorName(ui, a.tutor_id) : '', r.covered_skill_ids.map(id => skillName(ui, id)).join(' '), r.next_focus ? skillName(ui, r.next_focus) : '',
      r.followups.map(f => KIND[f.kind] + ' ' + f.item_refs.join(' ')).join(' '));
  });
}
function chosenReport(ui) { const all = shownReports(ui); return all.find(r => r.id === view.report) || all[0] || null; }
function reportList(ui) {
  const all = shownReports(ui), current = chosenReport(ui), node = el('div', {class: 'tw-reports'}, asOf(ui));
  for (const r of all) {
    const a = ui.aux.appointments.appointments.find(x => x.id === r.appointment_id), open = r.followups.filter(f => f.status === 'open').length;
    node.append(el('button', {type: 'button', class: 'record', 'data-report': r.id, 'aria-pressed': String(r.id === current?.id), onclick: () => select(ui, 'reports', {report: r.id, notice: null})},
      el('span', {class: 'tw-row'}, el('span', {class: 'tw-grow'}, el('span', {class: 'record-title'}, `${a ? tutorName(ui, a.tutor_id) : 'Tutor'} · ${a ? day(a.start) : ''}`),
        el('span', {class: 'record-subtitle'}, r.covered_skill_ids.map(id => skillName(ui, id)).join('; '))),
      open ? el('span', {class: 'tag'}, `${open} open`) : null)));
  }
  if (!all.length) node.append(el('div', {class: 'empty'}, el('h3', {}, 'No reports yet'), el('p', {}, search() ? 'No reports match the search.' : 'Tutors post a report after each attended session.')));
  setCount(all.length);
  return node;
}
function reportDetail(ui) {
  const r = chosenReport(ui), article = el('article', {class: 'tw-article'}, noticeBox(ui));
  if (!r) { article.append(el('div', {class: 'empty'}, el('h3', {}, 'No reports yet'), el('p', {}, 'Reports and their follow-ups appear here after attended sessions.'))); return article; }
  const a = ui.aux.appointments.appointments.find(x => x.id === r.appointment_id);
  article.dataset.report = r.id;
  article.append(el('span', {class: 'kicker'}, 'Tutor report'), el('h2', {}, a ? `${longDay(a.start)} with ${tutorName(ui, a.tutor_id)}` : 'Session report'),
    el('p', {class: 'tw-lead'}, `Posted ${at(r.posted_at)}`), section('Covered', tags(r.covered_skill_ids.map(id => skillName(ui, id)))),
    section('Next focus', el('p', {}, r.next_focus ? skillName(ui, r.next_focus) : 'Not set')));
  const list = section('Follow-ups');
  for (const f of r.followups) {
    const facts = [KIND[f.kind] || 'Follow-up', f.minutes ? `${f.minutes} minutes` : null, f.due_at ? `due ${at(f.due_at)}` : 'no due date'].filter(Boolean).join(' · ');
    list.append(el('div', {class: 'tw-followup', 'data-followup': f.id},
      el('div', {}, el('p', {}, el('strong', {}, facts)), el('small', {}, f.item_refs.length ? 'Items: ' + f.item_refs.join(', ') : 'No items'),
        el('small', {}, f.status === 'done' ? `Done ${at(f.done_at)}` : 'Open')),
      el('button', {type: 'button', class: f.status === 'open' ? 'primary' : '', onclick: () => toggle(ui, f)}, f.status === 'open' ? 'Mark done' : 'Open again')));
  }
  if (!r.followups.length) list.append(el('p', {}, 'This report has no follow-ups.'));
  article.append(list);
  return article;
}
async function toggle(ui, f) {
  if (busy) return;
  busy = true;
  try {
    await once(ui, TOOL.followup, {followup_id: f.id, status: f.status === 'open' ? 'done' : 'open'});
    view.notice = {section: 'reports', tone: 'ok', code: f.status === 'open' ? 'followup_done' : 'followup_open', title: f.status === 'open' ? 'Marked done' : 'Opened again', text: `${KIND[f.kind] || 'Follow-up'}${f.item_refs.length ? ': ' + f.item_refs.join(', ') : ''}`};
  } catch (e) {
    view.notice = e.code
      ? {section: 'reports', tone: 'error', code: e.code, title: 'Not saved', text: explain(e, ui)}
      : {section: 'reports', tone: 'error', code: 'unconfirmed', title: 'Not confirmed', text: 'The page could not confirm this change. The follow-ups below show what Tutorwell has now.'};
  } finally { busy = false; }
  await ui.refresh().catch(ui.error);
}

mount({
  id: 'tutorwell', title: 'Tutorwell', symbol: '✎', searchLabel: 'Search tutors, skills and appointments', initialSection: 'find',
  // The shared list is used only for its version; see the note at the top.
  list: TOOL.profile, collection: 'none', actions: [], load,
  sections: () => [{id: 'find', label: 'Find a time', symbol: '◷', count: false},
    {id: 'appointments', label: 'My appointments', symbol: '▤', count: false},
    {id: 'reports', label: 'Reports and follow-ups', symbol: '✓', count: false}],
  renderList: (shown, ui) => ({find: findList, appointments: appointmentList, reports: reportList}[ui.section] || findList)(ui),
  emptyView: ui => ({find: findDetail, appointments: appointmentDetail, reports: reportDetail}[ui.section] || findDetail)(ui)
});
