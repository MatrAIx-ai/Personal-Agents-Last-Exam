// The pages of someone's account, each beside the same list of sections (the Well Guide is in guide.js): vw-care-team /care-team, vw-messages /messages,
// vw-insurance-cards /account/insurance, vw-family /account/family, vw-my-reviews /account/reviews, vw-fees /account/fees,
// vw-profile /account/profile and vw-settings /account/settings. Every change is one tool call from a dialog or a switch.
import {h, icon, link, denied, notHere} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {portrait} from '../avatar.js';
import {carrierLogo} from '../marks.js';
import {modal, inline, writer, settle, remark, field, select, toast} from '../dialog.js';
import {zipRefusal} from './auth.js';
import {catalog, visited, starRow, providerHref, saveButton, orNotListed, metroName, showMore} from '../parts.js';
import {dateLong, dateMedium, localDate, timeTz, instant, instantLong, money, count, addDays, ageText, phoneOf} from '../format.js';
import {relationshipLabel, planText, planShort, TERMS_NOTE} from '../meta.js';
import {ACCOUNT_LINKS, NOT_HERE} from '../links.js';
import {logOut} from '../session.js';

// The frame of an account page: the sections at the left, the page at the right.
export function accountPage(household, key, {title, heading, line, route, cls = ''}, ...children) {
  const unread = household.unread_notices || 0;
  // In a narrow window the sections are one row that scrolls: bring the current one into sight.
  const reveal = () => { const on = nav.querySelector('.is-on'); if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = on.offsetLeft - 16; };
  const nav = h('nav', {class: 'acct-nav', 'aria-label': 'Your account'}, ACCOUNT_LINKS.map(([label, href, ic, k]) => link(href, {class: k === key ? 'is-on' : '', 'aria-current': k === key ? 'page' : null}, icon(ic), label, k === 'messages' && unread ? h('span', {class: 'menu-count'}, String(unread)) : null)));
  return {title, frame: 'site', route, cls: 'page-account ' + cls, after: reveal, node: h('div', {class: 'plain-page acct'}, nav,
    h('div', {class: 'acct-main'}, h('h1', {class: 'page-title'}, heading || title), line ? h('p', {class: 'page-desc'}, line) : null, children))};
}
const homeTzOf = household => (household.metro && household.metro.tz_label) || '';
const dl = rows => h('dl', {class: 'review-list'}, rows.filter(Boolean).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, orNotListed(v))]));
const may = (tool, el) => (allowed(tool) ? el : denied(el));
const btn = (label, onclick, cls = 'btn btn-outline btn-small') => h('button', {type: 'button', class: cls, onclick}, label);
const full = p => p.first_name + ' ' + p.last_name;

// A dialog with a form: `fields` is what it shows, `send()` gives [tool, args], or a sentence when something is missing;
// `refused(e)` a sentence for an App error, or [sentence, the control it is about].
function formDialog(ctx, {title, subtitle, fields, submit, send, done, danger, refused}) {
  const m = modal({title, subtitle, cls: 'form-dialog'});
  const w = writer(m, {reload: async () => { m.close(); await ctx.refresh(); }, onError: (e, u) => { const why = refused && refused(e); if (why) { const [text, control] = [].concat(why); u.error(e, null, null, text); if (control) u.concerns(control); } return !!why; }});
  const hint = h('p', {class: 'field-error', role: 'alert', hidden: true});
  const settled = () => { settle(hint, send); m.settle(); };
  const form = h('form', {class: 'dialog-form', onsubmit: ev => {
    ev.preventDefault();
    const x = send();
    hint.hidden = true;
    if (typeof x === 'string') { m.clearError(); remark(hint, x); return; }
    w.submit(x[0], x[1], async r => { m.close(); if (done) await done(r); else await ctx.refresh(); });
  }, oninput: settled, onchange: settled}, fields, hint, m.conflictBox, m.errorBox, h('div', {class: 'modal-foot'}, btn('Never mind', () => m.close(), 'btn btn-outline'), h('button', {type: 'submit', class: danger ? 'btn btn-danger' : 'btn btn-primary'}, submit)));
  m.foot.remove();
  m.body.append(form);
  return m;
}
const input = (attrs, value = '') => h('input', {class: 'input', type: 'text', autocomplete: 'off', ...attrs, value: value === null ? '' : value});

// ---------- care team ----------
export async function careTeamPage(ctx) {
  const household = await ctx.household(), people = household.patients || [];
  const who = people.some(p => p.id === ctx.query.get('patient')) ? ctx.query.get('patient') : '';
  const show = ['saved', 'seen'].includes(ctx.query.get('show')) ? ctx.query.get('show') : '';
  const r = await read('care_team.get', who ? {patient_id: who} : {});
  const href = (s, p) => { const q = new URLSearchParams({...(s ? {show: s} : {}), ...(p ? {patient: p} : {})}).toString(); return '/care-team' + (q ? '?' + q : ''); };
  const all = r.clinicians || [], xs = all.filter(c => (show === 'saved' ? c.saved : show === 'seen' ? c.visit_count : true));
  const nameOf = id => (people.find(p => p.id === id) || {}).first_name;
  const person = select([['', 'Everyone'], ...people.map(p => [p.id, p.first_name])], who, {class: 'select select-inline', 'aria-label': 'Whose doctors', onchange: ev => ctx.navigate(href(show, ev.target.value))});
  const row = c => h('article', {class: 'team-row', dataset: {id: c.provider.id}}, portrait(c.provider, {size: 80}),
    h('div', {}, link(providerHref(c.provider.id), {class: 'dir-name'}, c.provider.display_name), h('p', {class: 'dir-sub'}, c.provider.specialty_label || c.provider.primary_specialty.label), c.provider.practice ? h('p', {class: 'dir-sub muted'}, c.provider.practice.name) : null,
      h('div', {class: 'team-lines'}, c.next_visit ? h('p', {}, h('b', {}, 'Next visit: '), link('/appointments/' + encodeURIComponent(c.next_visit.appointment_id), {}, instant(c.next_visit.start, c.next_visit.tz_label)), ' · ' + c.next_visit.visit_reason + (nameOf(c.next_visit.patient_id) ? ' for ' + nameOf(c.next_visit.patient_id) : '')) : null,
        c.last_visit ? h('p', {}, h('b', {}, 'Last visit: '), link('/appointments/' + encodeURIComponent(c.last_visit.appointment_id), {}, dateMedium(localDate(c.last_visit.start))), ' · ' + c.last_visit.visit_reason + (nameOf(c.last_visit.patient_id) ? ' for ' + nameOf(c.last_visit.patient_id) : '')) : null,
        h('p', {class: 'muted'}, c.visit_count ? count(c.visit_count, 'visit') + ' so far' : 'No visits yet'))),
    h('div', {class: 'ap-actions'}, link(providerHref(c.provider.id, c.last_visit ? {patient: c.last_visit.patient_id} : {}), {class: 'btn btn-primary btn-small'}, c.visit_count ? 'Book again' : 'Book online'), saveButton(c.provider.id, c.saved, {variant: 'button', small: true, name: c.provider.display_name, household, onChange: () => ctx.refresh()})));
  return accountPage(household, 'care-team', {title: 'Your care team', heading: 'Care team', line: 'The doctors you saved, and those your family has seen or is about to see.', route: 'care-team'},
    h('div', {class: 'acct-tools'}, h('nav', {class: 'tabs', 'aria-label': 'Which doctors'}, [['', 'All', all.length], ['saved', 'Saved', all.filter(c => c.saved).length], ['seen', 'Seen before', all.filter(c => c.visit_count).length]].map(([k, l, n]) => link(href(k, who), {class: 'tab' + (k === show ? ' is-on' : ''), 'aria-current': k === show ? 'page' : null}, l + ' (' + n + ')'))), people.length > 1 ? person : null),
    xs.length ? [['Recently saved', xs.filter(c => !visited(c)).sort((a, b) => Date.parse(b.saved_at) - Date.parse(a.saved_at))], ['Doctors your family visits', xs.filter(visited)]].filter(([, list]) => list.length).map(([head, list]) => h('section', {class: 'team-part'}, h('h2', {class: 'section-title'}, head), h('div', {class: 'cards'}, list.map(row)))) : h('div', {class: 'empty ap-empty'}, h('p', {}, 'Nobody here yet. Save a doctor from their profile to keep them in reach.'), link('/doctors', {class: 'ulink'}, 'Browse doctors')));
}

// ---------- messages ----------
const TOPICS = [['', 'All'], ['visits', 'Visits'], ['reminders', 'Reminders'], ['insurance', 'Insurance'], ['fees', 'Fees'], ['reviews', 'Reviews'], ['account', 'Account']];
export async function messagesPage(ctx) {
  const household = await ctx.household(), tz = homeTzOf(household), topic = ctx.query.get('topic') || '', unreadOnly = ctx.query.get('unread') === '1';
  const r = await read('notices.list', {}), all = (r.notices || []).slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1)), unread = r.unread_count || 0;
  const xs = all.filter(n => (!topic || n.category === topic) && (!unreadOnly || !n.read_at)), shown = Number(ctx.query.get('n')) || 20;
  const href = patch => { const q = new URLSearchParams(Object.entries({topic, unread: unreadOnly ? '1' : '', ...patch}).filter(([, v]) => v)).toString(); return '/messages' + (q ? '?' + q : ''); };
  const holder = h('div', {}), ui = inline(holder), w = writer(ui, {reload: () => ctx.refresh()});
  const mark = args => w.submit('notices.mark_read', args, () => ctx.refresh());
  const row = n => h('article', {class: 'msg-row' + (n.read_at ? '' : ' is-unread'), dataset: {id: n.id}}, h('span', {class: 'msg-dot', 'aria-hidden': 'true'}),
    h('div', {}, h('p', {class: 'msg-title'}, n.title, n.read_at ? null : h('span', {class: 'sr-only'}, ' (unread)')), h('p', {}, n.body),
      h('div', {class: 'msg-links'}, n.appointment_id ? link('/appointments/' + encodeURIComponent(n.appointment_id), {class: 'ulink'}, 'See the visit') : null,
        n.kind === 'password_reset' ? link('/password?step=new', {class: 'ulink'}, 'Set a new password') : null, n.read_at ? null : may('notices.mark_read', h('button', {type: 'button', class: 'link-btn', onclick: () => mark({notice_ids: [n.id]})}, 'Mark as read')))), h('p', {class: 'msg-when'}, instant(n.created_at, tz)));
  const topics = TOPICS.filter(([k]) => !k || all.some(n => n.category === k));
  return accountPage(household, 'messages', {title: 'Your messages', heading: 'Messages', line: unread ? count(unread, 'unread message') : 'You have read everything.', route: 'messages'},
    h('div', {class: 'acct-tools'}, h('div', {class: 'chip-list'}, topics.map(([k, l]) => link(href({topic: k}), {class: 'chip' + (k === topic ? ' is-on' : ''), 'aria-current': k === topic ? 'page' : null}, l)), link(href({unread: unreadOnly ? '' : '1'}), {class: 'chip' + (unreadOnly ? ' is-on' : '')}, 'Unread only')),
      h('div', {class: 'btn-row'}, unread ? may('notices.mark_read', btn('Mark all as read', () => mark({all: true}))) : null, notHere('button', {class: 'btn btn-outline btn-small'}, NOT_HERE.officeMessage, 'Message an office'))), holder, ui.conflictBox, ui.errorBox,
    xs.length ? h('div', {class: 'cards'}, xs.slice(0, shown).map(row)) : h('p', {class: 'empty ap-empty'}, 'No messages here.'), xs.length > shown ? h('p', {class: 'ap-empty'}, link(href({n: String(shown + 20)}), {class: 'btn btn-outline'}, 'Show older messages')) : null);
}

// ---------- insurance ----------
export async function insurancePage(ctx) {
  const household = await ctx.household(), cat = await catalog(), today = await ctx.today(), people = household.patients || [];
  const cards = (await read('insurance.cards', {})).cards || [];
  const planFields = (values = {}) => {
    let plan = cat.plans.find(p => p.id === values.plan) || null;
    const kinds = [['medical', 'Medical'], ['dental', 'Dental'], ['vision', 'Vision']].filter(([k]) => cat.plans.some(p => (p.kind || 'medical') === k));
    const kind = select(kinds, (plan && plan.kind) || (kinds[0] || [])[0], {class: 'select', 'aria-label': 'Kind of plan'});
    const carrier = h('select', {class: 'select', 'aria-label': 'Carrier'}), planSel = h('select', {class: 'select', 'aria-label': 'Plan'});
    // What someone in the home city takes comes first; the rest is mostly sold elsewhere.
    const split = xs => { const opt = x => h('option', {value: x.id}, x.name), here = xs.filter(x => x.provider_count !== 0), rest = xs.filter(x => x.provider_count === 0), at = metroName(household.metro) || 'your city'; return rest.length ? [...(here.length ? [h('optgroup', {label: 'Taken in ' + at}, here.map(opt))] : []), h('optgroup', {label: 'Nobody in ' + at + ' takes these'}, rest.map(opt))] : xs.map(opt); };
    const fillPlans = () => { const xs = cat.plans.filter(p => p.carrier_id === carrier.value && (p.kind || 'medical') === kind.value); planSel.replaceChildren(h('option', {value: ''}, carrier.value ? 'Choose a plan' : 'Choose a carrier first'), ...split(xs)); planSel.disabled = !carrier.value; };
    const fill = () => { const ids = new Set(cat.plans.filter(p => (p.kind || 'medical') === kind.value).map(p => p.carrier_id)); carrier.replaceChildren(h('option', {value: ''}, 'Choose a carrier'), ...split(cat.carriers.filter(c => ids.has(c.id)))); fillPlans(); };
    kind.addEventListener('change', fill); carrier.addEventListener('change', fillPlans); fill();
    if (plan) { carrier.value = plan.carrier_id; fillPlans(); planSel.value = plan.id; }
    return {planSel, node: [kinds.length > 1 ? field('Kind of plan', kind) : null, field('Carrier', carrier), field('Plan', planSel, {cls: 'is-wide'})]};
  };
  const affected = r => { const n = (r.affected_appointments || []).length; toast(n ? 'Saved. ' + count(n, 'upcoming visit needs', 'upcoming visits need') + ' another way to pay: see Appointments.' : 'Saved.'); return ctx.refresh(); };
  const cardPhoto = cls => notHere('button', {class: cls}, NOT_HERE.cardPhoto, 'Upload a photo of your card');
  const add = pid => {
    const f = planFields(), member = input({'aria-label': 'Member ID', maxlength: 40}), group = input({'aria-label': 'Group number', maxlength: 40}), start = input({type: 'date', 'aria-label': 'First day'}, today), end = input({type: 'date', 'aria-label': 'Last day'});
    const who = select(people.map(p => [p.id, full(p)]), pid || (people[0] || {}).id, {class: 'select', 'aria-label': 'Who is covered'});
    // One card often covers the family: the others are ticked, and it is typed once.
    const ticks = people.map(p => ({p, box: h('input', {type: 'checkbox', 'aria-label': full(p) + ' too'})})), lines = h('div', {class: 'also-list'});
    const also = people.length > 1 ? h('div', {class: 'is-wide', role: 'group', 'aria-label': 'Also on this card'}, h('span', {class: 'field-label'}, 'Also on this card (optional)'), lines) : null;
    const drawAlso = () => lines.replaceChildren(...ticks.filter(t => t.p.id !== who.value).map(t => h('label', {class: 'check-line'}, t.box, h('span', {}, full(t.p)))));
    who.addEventListener('change', () => { for (const t of ticks) if (t.p.id === who.value) t.box.checked = false; drawAlso(); });
    drawAlso();
    const others = () => ticks.filter(t => t.p.id !== who.value && t.box.checked).map(t => t.p.id);
    formDialog(ctx, {title: 'Add insurance', refused: e => { const m = /^(.+?) already has the (\w+) plan (.+) \(cov-/.exec(e.code === 'plan_overlap' ? e.message : ''); return m ? m[1] + ' already has a ' + m[2] + ' plan, ' + m[3] + ', on some of these dates. End or switch that plan first' + (others().length ? ', or take ' + m[1] + ' off this card. Nobody got the new plan yet.' : '.') : ''; }, submit: 'Add this plan', fields: h('div', {class: 'form-grid'}, h('p', {class: 'is-wide small'}, 'Copy the details from the card.'), field('Who is covered', who, {cls: 'is-wide'}), also, f.node, field('Member ID', member), field('Group number (optional)', group), field('First day', start), field('Last day (optional)', end)),
      send: () => (!f.planSel.value ? 'Choose a carrier and a plan.' : !member.value.trim() ? 'Enter the member ID from your card.' : ['insurance.set', {patient_id: who.value, ...(others().length ? {also_patient_ids: others()} : {}), action: 'add', plan_id: f.planSel.value, member_id: member.value.trim(), ...(group.value.trim() ? {group_number: group.value.trim()} : {}), ...(start.value ? {start_date: start.value} : {}), ...(end.value ? {end_date: end.value} : {})}]), done: affected});
  };
  const replace = c => {
    const f = planFields(), member = input({'aria-label': 'Member ID', maxlength: 40}), group = input({'aria-label': 'Group number', maxlength: 40}), start = input({type: 'date', 'aria-label': 'First day'}, addDays(today, 1));
    formDialog(ctx, {title: 'Switch to another plan', subtitle: c.plan_name + ' ends the day before the new one starts.', submit: 'Switch plans', fields: h('div', {class: 'form-grid'}, f.node, field('Member ID', member), field('Group number (optional)', group), field('First day of the new plan', start)),
      send: () => (!f.planSel.value ? 'Choose a carrier and a plan.' : !member.value.trim() ? 'Enter the member ID from your new card.' : !start.value ? 'Choose the first day.' : ['insurance.set', {patient_id: c.patient.id, action: 'replace', coverage_id: c.coverage_id, plan_id: f.planSel.value, member_id: member.value.trim(), ...(group.value.trim() ? {group_number: group.value.trim()} : {}), start_date: start.value}]), done: affected});
  };
  const edit = c => {
    const member = input({'aria-label': 'Member ID', maxlength: 40}, c.member_id), group = input({'aria-label': 'Group number', maxlength: 40}, c.group_number || '');
    formDialog(ctx, {title: 'Edit card details', submit: 'Save', fields: h('div', {class: 'form-grid'}, field('Member ID', member), field('Group number', group)), send: () => (!member.value.trim() ? 'Enter the member ID.' : ['insurance.set', {patient_id: c.patient.id, action: 'edit', coverage_id: c.coverage_id, member_id: member.value.trim(), ...(group.value.trim() ? {group_number: group.value.trim()} : {})}]), done: affected});
  };
  const end = c => {
    const last = input({type: 'date', 'aria-label': 'Last covered day'}, c.last_day || today);
    formDialog(ctx, {title: 'End this plan', submit: 'Set the last day', fields: field('Last covered day', last), send: () => (last.value ? ['insurance.set', {patient_id: c.patient.id, action: 'end', coverage_id: c.coverage_id, end_date: last.value}] : 'Choose a day.'), done: affected});
  };
  const remove = c => formDialog(ctx, {title: 'Remove this plan?', subtitle: c.plan_name + ' of ' + full(c.patient), submit: 'Remove', danger: true, fields: h('p', {}, 'A plan that a visit was booked with stays on file; you can set its last day instead.'), send: () => ['insurance.set', {patient_id: c.patient.id, action: 'remove', coverage_id: c.coverage_id}], done: affected});
  const state = {active: ['Active', 'ok'], upcoming: ['Starts later', 'done'], ended: ['Ended', 'off']};
  const cardOf = c => h('article', {class: 'ins-card' + (c.state === 'ended' ? ' is-ended' : ''), dataset: {id: c.coverage_id}}, h('div', {class: 'ins-card-top'}, carrierLogo(c.carrier, {width: 140}), h('span', {class: 'status-chip status-' + state[c.state][1]}, state[c.state][0])),
    h('dl', {}, h('div', {class: 'is-wide'}, h('dt', {}, 'Plan'), h('dd', {}, planShort(c.carrier.name, c.plan_name) + (c.kind && c.kind !== 'medical' ? ' (' + c.kind + ')' : ''))), h('div', {}, h('dt', {}, 'Member ID'), h('dd', {}, c.member_id)), h('div', {}, h('dt', {}, 'Group'), h('dd', {}, c.group_number || '–')),
      h('div', {}, h('dt', {}, 'Member'), h('dd', {}, full(c.patient))), h('div', {}, h('dt', {}, 'Covered'), h('dd', {}, c.last_day ? dateMedium(c.from) + ' – ' + dateMedium(c.last_day) : (c.state === 'upcoming' ? 'From ' : 'Since ') + dateMedium(c.from)))),
    h('div', {class: 'ins-card-foot'}, c.state === 'ended' ? null : may('insurance.set', h('button', {type: 'button', class: 'link-btn', onclick: () => replace(c)}, 'Switch plans')), may('insurance.set', h('button', {type: 'button', class: 'link-btn', onclick: () => edit(c)}, 'Edit')),
      c.state === 'ended' ? null : may('insurance.set', h('button', {type: 'button', class: 'link-btn', onclick: () => end(c)}, 'End')), may('insurance.set', h('button', {type: 'button', class: 'link-btn', onclick: () => remove(c)}, 'Remove'))));
  const newBtn = may('insurance.set', btn('Add insurance', () => add(''), 'btn btn-primary'));
  return accountPage(household, 'insurance', {title: 'Your insurance', heading: 'Insurance', line: 'The cards we use to show who is in network and to book your visits.', route: 'insurance'}, h('div', {class: 'btn-row acct-tools is-start'}, newBtn, cardPhoto('btn btn-outline')),
    h('div', {class: 'ins-people'}, people.map(p => { const mine = cards.filter(c => c.patient.id === p.id), now = mine.filter(c => c.state !== 'ended'), old = mine.filter(c => c.state === 'ended');
      return h('section', {class: 'ap-group'}, h('h2', {class: 'ap-group-title'}, full(p), h('span', {class: 'muted'}, relationshipLabel(p.relationship))), now.length ? h('div', {class: 'cards-2 is-tight'}, now.map(cardOf)) : h('p', {class: 'empty'}, 'No plan on file. ', may('insurance.set', h('button', {type: 'button', class: 'link-btn', onclick: () => add(p.id)}, 'Add one'))),
        old.length ? h('details', {class: 'older'}, h('summary', {}, count(old.length, 'earlier plan')), h('div', {class: 'cards-2 is-tight'}, old.map(cardOf))) : null); })));
}

// ---------- family ----------
const SEXES = [['', 'Choose'], ['female', 'Female'], ['male', 'Male']], RELATIONS = [['spouse', 'Spouse'], ['partner', 'Partner'], ['child', 'Child'], ['parent', 'Parent'], ['other', 'Someone else']];
// Whoever came from a booking to add somebody (?back=/book/…) sees the time that is held meanwhile, and the way back to it.
function heldTime(household, back) {
  const hold = (household.holds || []).find(x => '/book/' + encodeURIComponent(x.hold_id) === back.split('?')[0]);
  return h('div', {class: 'note-box back-to-booking', role: 'status'}, icon('clock', 'icon'), h('div', {class: 'msg-body'},
    h('span', {}, hold ? 'We hold ' + dateLong(localDate(hold.start)) + ' at ' + timeTz(hold.start, hold.tz_label) + ' for you until ' + timeTz(hold.expires_at, hold.tz_label) + '.' : 'The time you were booking is no longer held.'),
    link(back, {class: 'btn btn-small btn-primary'}, 'Back to your booking')));
}
export async function familyPage(ctx) {
  const household = await ctx.household(), today = await ctx.today(), people = household.patients || [], back = /^\/book\/[\w%.-]+(\?|$)/.test(ctx.query.get('back') || '') ? ctx.query.get('back') : '';
  // The person just added is the one the visit is for.
  const added = async p => { toast(p.first_name + ' is in your family now.'); if (!back) return ctx.refresh(); const [path, q] = back.split('?'), u = new URLSearchParams(q); for (const k of ['cov', 'pay', 'reason']) u.delete(k); u.set('patient', p.id); return ctx.navigate('/account/family?back=' + encodeURIComponent(path + '?' + u)); };
  const adults = people.filter(p => p.age >= 18);
  const personForm = p => {
    const self = p && p.relationship === 'self';
    const first = input({'aria-label': 'First name', maxlength: 60}, p && p.first_name), last = input({'aria-label': 'Last name', maxlength: 60}, p && p.last_name), born = input({type: 'date', max: today, 'aria-label': 'Date of birth'}, p && p.birth_date), sex = select(SEXES, (p && p.sex) || '', {class: 'select', 'aria-label': 'Sex'});
    const rel = select(RELATIONS.some(([v]) => p && v === p.relationship) || !p ? RELATIONS : [[p.relationship, relationshipLabel(p.relationship)], ...RELATIONS], (p && p.relationship) || 'child', {class: 'select', 'aria-label': 'Relationship'});
    const guard = select([['', 'Nobody'], ...adults.filter(a => !p || a.id !== p.id).map(a => [a.person_id, full(a)])], p ? p.guardian_person_id || '' : (adults[0] || {}).person_id, {class: 'select', 'aria-label': 'Responsible adult'});
    const missing = () => (!first.value.trim() || !last.value.trim() ? 'Enter a first and a last name.' : !born.value ? 'Enter the date of birth.' : !sex.value ? 'Choose the sex on the insurance card.' : '');
    return {node: h('div', {class: 'form-grid'}, field('First name', first), field('Last name', last), field('Date of birth', born), field('Sex', sex), self ? null : field('Relationship to you', rel), self ? null : field('Responsible adult', guard, {hint: 'Needed for anyone under 18.'})), missing,
      values: () => ({first_name: first.value.trim(), last_name: last.value.trim(), birth_date: born.value, sex: sex.value, ...(self ? {} : {relationship: rel.value, guardian_person_id: guard.value || null})})};
  };
  const add = () => { const f = personForm(null); formDialog(ctx, {title: 'Add a family member', submit: 'Add', fields: f.node, send: () => f.missing() || ['patients.add', (({guardian_person_id: g, ...v}) => ({...v, ...(g ? {guardian_person_id: g} : {})}))(f.values())], done: r => added(r.patient)}); };
  const edit = p => { const f = personForm(p); formDialog(ctx, {title: 'Edit ' + p.first_name + '’s details', submit: 'Save', fields: f.node, send: () => {
    const miss = f.missing(); if (miss) return miss;
    const v = f.values(), ch = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== (p[k] === undefined ? null : p[k])));
    return Object.keys(ch).length ? ['patients.update', {patient_id: p.id, ...ch}] : 'Nothing has changed.';
  }, done: () => { toast('Saved.'); return ctx.refresh(); }}); };
  const remove = p => formDialog(ctx, {title: 'Remove ' + p.first_name + '?', submit: 'Remove', danger: true, fields: h('p', {}, 'Past visits stay on your account. Someone with an upcoming visit cannot be removed until it is canceled.'), send: () => ['patients.remove', {patient_id: p.id}], done: () => { toast(p.first_name + ' was removed.'); return ctx.refresh(); }});
  return accountPage(household, 'family', {title: 'Your family', heading: 'Family', line: 'The people you book visits for.', route: 'family'}, back ? heldTime(household, back) : null, h('div', {class: 'btn-row acct-tools'}, may('patients.add', btn('Add a family member', add, 'btn btn-primary'))),
    h('div', {class: 'cards-2'}, people.map(p => { const cov = (p.coverages || []).find(c => c.id === p.current_coverage_id), g = people.find(x => x.person_id === p.guardian_person_id);
      return h('article', {class: 'card', dataset: {id: p.id}}, h('div', {class: 'card-head'}, h('div', {class: 'person'}, h('span', {class: 'person-dot', 'aria-hidden': 'true'}, (p.first_name[0] + p.last_name[0]).toUpperCase()), h('div', {}, h('h2', {}, full(p)), h('p', {class: 'muted small'}, relationshipLabel(p.relationship))))),
        dl([['Date of birth', dateLong(p.birth_date).replace(/^\w+, /, '') + ' (' + (p.age >= 2 ? p.age : ageText(p.birth_date, today)) + ')'], ['Sex', p.sex ? p.sex.charAt(0).toUpperCase() + p.sex.slice(1) : ''], g ? ['Responsible adult', full(g)] : null, ['Insurance', cov ? planText(cov.carrier_name, cov.plan_name) : 'None on file']]),
        h('div', {class: 'btn-row'}, may('patients.update', btn('Edit', () => edit(p))), link('/appointments?patient=' + encodeURIComponent(p.id), {class: 'btn btn-outline btn-small'}, 'Visits'), p.relationship === 'self' ? null : may('patients.remove', btn('Remove', () => remove(p), 'btn btn-ghost btn-small')))); })));
}

// ---------- reviews ----------
export async function reviewsPage(ctx) {
  const household = await ctx.household(), tz = homeTzOf(household), r = await read('reviews.mine', {});
  const who = id => { const p = (household.patients || []).find(x => x.id === id); return p ? ' for ' + p.first_name : ''; };
  // The visits still to review, a few at a time, so that what the family wrote stays in reach.
  const waiting = h('div', {class: 'saved-strip'}), moreWaiting = showMore(waiting, r.to_review || [], v => h('div', {class: 'saved-chip'}, portrait(v.provider, {size: 48}),
      h('span', {}, h('span', {class: 'saved-name'}, v.provider.display_name), h('span', {class: 'saved-spec'}, dateMedium(localDate(v.start)) + who(v.patient_id))), h('span', {class: 'push'}, may('reviews.submit', link('/appointments/' + encodeURIComponent(v.appointment_id) + '/review', {class: 'btn btn-outline btn-small'}, 'Leave a review')))), 6, 'Show more visits to review');
  return accountPage(household, 'reviews', {title: 'Your reviews', heading: 'Reviews', line: 'What you wrote after your visits, and the visits you can still review.', route: 'reviews'},
    (r.to_review || []).length ? h('section', {class: 'ap-group'}, h('h2', {class: 'ap-group-title'}, 'Waiting for your review', h('span', {class: 'muted'}, count(r.to_review.length, 'visit'))), waiting, moreWaiting) : null,
    h('section', {class: 'ap-group'}, h('h2', {class: 'ap-group-title'}, 'Written by you', h('span', {class: 'muted'}, count((r.reviews || []).length, 'review'))), (r.reviews || []).length ? h('div', {class: 'cards is-tight'}, r.reviews.map(v => h('article', {class: 'card', dataset: {id: v.id}}, h('div', {class: 'card-head'}, h('div', {}, h('h3', {}, link(providerHref(v.provider_id), {class: 'dir-name'}, v.provider_name)), h('p', {class: 'muted small'}, 'Visit of ' + dateMedium(localDate(v.visit_start)) + who(v.patient_id))), starRow(v.ratings.overall)),
      v.text ? h('p', {}, v.text) : h('p', {class: 'muted'}, 'Stars only.'), h('p', {class: 'review-by'}, 'Bedside manner ' + v.ratings.bedside + ' · Wait time ' + v.ratings.wait + ' · ' + (v.updated_at ? 'Edited ' + instant(v.updated_at, tz) : 'Written ' + instant(v.submitted_at, tz))), h('div', {class: 'btn-row'}, link('/appointments/' + encodeURIComponent(v.appointment_id) + '/review', {class: 'btn btn-outline btn-small'}, 'Edit'), link('/appointments/' + encodeURIComponent(v.appointment_id), {class: 'btn btn-ghost btn-small'}, 'See the visit')))))
      : h('p', {class: 'empty'}, 'You have not written a review yet.')));
}

// ---------- fees ----------
export async function feesPage(ctx) {
  const household = await ctx.household(), r = await read('fees.list', {}), xs = r.fees || [], t = r.totals || {}, KIND = {late_cancel: 'Late cancellation', no_show: 'Missed visit'};
  const who = id => { const p = (household.patients || []).find(x => x.id === id); return p ? p.first_name : ''; };
  return accountPage(household, 'fees', {title: 'Fees', heading: 'Fees', line: 'Noted after a late cancellation or a missed visit. These follow ' + TERMS_NOTE, route: 'fees'},
    xs.length ? [h('p', {class: 'acct-tools'}, h('span', {}, h('b', {}, money(t.recorded_cents)), ' noted', t.waived_cents ? [' · ', h('b', {}, money(t.waived_cents)), ' waived'] : null)), h('div', {class: 'cards'}, xs.map(f => h('article', {class: 'card', dataset: {id: f.id}}, h('div', {class: 'card-head'}, h('div', {}, h('h3', {}, KIND[f.kind] || 'Fee'), h('p', {class: 'muted small'}, f.appointment.practice_name)), h('div', {}, h('b', {}, money(f.amount_cents)), ' ', h('span', {class: 'status-chip status-' + (f.status === 'waived' ? 'ok' : 'warn')}, f.status === 'waived' ? 'Waived' : 'Noted'))),
      h('p', {}, link('/appointments/' + encodeURIComponent(f.appointment.id), {class: 'ulink'}, 'Visit with ' + f.appointment.provider_name), ' on ' + dateMedium(localDate(f.appointment.start)) + (who(f.appointment.patient_id) ? ' for ' + who(f.appointment.patient_id) : '')))))] : h('p', {class: 'empty ap-empty'}, 'You have no fees.'));
}

// ---------- profile and settings ----------
const LANGS = ['English', 'Spanish', 'Mandarin', 'Cantonese', 'Korean', 'Tagalog', 'Vietnamese', 'Farsi', 'Armenian', 'Russian', 'Arabic', 'Hindi', 'French', 'Portuguese'];
export async function profilePage(ctx) {
  const household = await ctx.household(), r = await read('account.get', {}), a = r.account, me = r.holder || {}, home = r.home || {}, ad = a.address;
  const edit = (title, fields, send, refused) => formDialog(ctx, {title, refused, submit: 'Save', fields: h('div', {class: 'form-grid'}, fields), send, done: () => { toast('Saved.'); return ctx.refresh(); }});
  const contact = () => { const email = input({type: 'email', 'aria-label': 'Email'}, a.email), phone = input({type: 'tel', 'aria-label': 'Phone'}, a.phone), lang = select([['', 'No preference'], ...LANGS.map(l => [l, l])], a.preferred_language || '', {class: 'select', 'aria-label': 'Preferred language'});
    edit('Contact details', [field('Email', email, {cls: 'is-wide'}), field('Phone', phone), field('Preferred language', lang)], () => (!/^\S+@\S+\.\S+$/.test(email.value.trim()) ? 'Enter a complete email address.' : phoneOf(phone.value) === null ? 'Enter the phone with its area code, ten digits in all, or leave it empty.' : ['account.update', {email: email.value.trim(), ...(phoneOf(phone.value) ? {phone: phoneOf(phone.value)} : {}), ...(lang.value ? {preferred_language: lang.value} : {})}])); };
  const address = () => { const street = input({'aria-label': 'Street'}, ad && ad.street), city = input({'aria-label': 'City'}, ad && ad.city), state = input({'aria-label': 'State', maxlength: 2}, ad && ad.state), zip = input({'aria-label': 'ZIP', maxlength: 5, inputmode: 'numeric'}, ad && ad.zip), near = input({'aria-label': 'Search near', maxlength: 5, inputmode: 'numeric'}, home.zip);
    edit('Home address', [field('Street', street, {cls: 'is-wide'}), field('City', city), field('State', state), field('ZIP', zip), field('Search near this ZIP', near, {hint: 'Searches start here. Use a ZIP in one of our ten cities.'})], () => (!/^\d{5}$/.test(near.value.trim()) ? 'Enter a five-digit ZIP to search near.' : street.value.trim() && !(city.value.trim() && /^[A-Za-z]{2}$/.test(state.value.trim()) && /^\d{5}$/.test(zip.value.trim())) ? 'Complete the city, the two-letter state and the ZIP.' : ['account.update', {home_zip: near.value.trim(), ...(street.value.trim() ? {address: {street: street.value.trim(), city: city.value.trim(), state: state.value.trim().toUpperCase(), zip: zip.value.trim()}} : {})}]), e => (e.code === 'not_found' ? [zipRefusal(near.value.trim()).replace('Home ZIP code', 'Search near this ZIP'), near] : '')); };
  return accountPage(household, 'profile', {title: 'Your profile', heading: 'Profile', route: 'profile'}, h('div', {class: 'cards'},
    h('section', {class: 'card'}, h('div', {class: 'card-head'}, h('h2', {}, 'About you'), link('/account/family', {class: 'btn btn-outline btn-small'}, 'Edit')), dl([['Name', me.first_name ? full(me) : ''], ['Date of birth', me.birth_date ? dateLong(me.birth_date).replace(/^\w+, /, '') : ''], ['Sex', me.sex ? me.sex.charAt(0).toUpperCase() + me.sex.slice(1) : '']])),
    h('section', {class: 'card'}, h('div', {class: 'card-head'}, h('h2', {}, 'Contact details'), may('account.update', btn('Edit', contact))), dl([['Email', a.email], ['Phone', a.phone], ['Preferred language', a.preferred_language || 'No preference']])),
    h('section', {class: 'card'}, h('div', {class: 'card-head'}, h('h2', {}, 'Home'), may('account.update', btn('Edit', address))), dl([['Address', ad ? ad.street + ', ' + ad.city + ', ' + ad.state + ' ' + ad.zip : ''], ['Searches start near', (home.city ? home.city + ', ' + (home.metro ? home.metro.state : '') : metroName(home.metro)) + ' ' + (home.zip || '')]])),
    h('section', {class: 'card'}, h('div', {class: 'card-head'}, h('h2', {}, 'Insurance'), link('/account/insurance', {class: 'btn btn-outline btn-small'}, 'See your cards')), h('p', {}, count((household.patients || []).filter(p => p.current_coverage_id).length, 'person', 'people') + ' in your family with a plan in effect.'))));
}

export async function settingsPage(ctx) {
  const household = await ctx.household(), tz = homeTzOf(household), r = await read('account.get', {}), p = r.preferences || {}, a = r.account;
  const card = h('section', {class: 'card'}), ui = inline(card), w = writer(ui, {reload: () => ctx.refresh()});
  const row = (key, label, line) => {
    const b = h('button', {type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(!!p[key]), 'aria-label': label, dataset: {pref: key}, onclick: () => w.submit('preferences.update', {[key]: !p[key]}, () => { toast('Saved.'); return ctx.refresh(); })});
    return h('div', {class: 'switch-row'}, h('div', {}, h('p', {}, h('b', {}, label)), h('p', {class: 'muted small'}, line)), may('preferences.update', b));
  };
  const always = (label, line) => h('div', {class: 'switch-row'}, h('div', {}, h('p', {}, h('b', {}, label)), h('p', {class: 'muted small'}, line)), h('span', {class: 'always-on'}, 'Always on'));
  card.append(h('h2', {}, 'Notifications'), h('p', {class: 'muted small'}, 'What we write to you about.'), row('reminders_email', 'Visit reminders by email', 'Before each visit.'), row('reminders_text', 'Visit reminders by text', 'Your choice is kept, but this site cannot send text messages.'), row('review_requests_email', 'Asking for a review', 'After a visit.'), row('news_email', 'News from Visitwise', 'New cities and features.'),
    always('Bookings and changes', 'When a visit is booked, moved or canceled.'), always('Insurance and fees', 'When a plan stops being in network, or a fee is noted.'), ui.conflictBox, ui.errorBox);
  // The sections in the reference's order. Those with a page of their own say what is on it and lead there.
  const me = r.holder || {}, people = household.patients || [], cards = people.reduce((n, x) => n + (x.coverages || []).filter(c => c.active_today).length, 0);
  const part = (title, text, ...actions) => h('section', {class: 'card'}, h('h2', {}, title), h('p', {}, text), h('div', {class: 'btn-row'}, actions));
  const to = (href, label) => link(href, {class: 'btn btn-outline btn-small'}, label);
  return accountPage(household, 'settings', {title: 'Settings', route: 'settings'}, h('div', {class: 'cards'},
    part('Personal information', [me.first_name ? full(me) : '', a.email, a.phone].filter(Boolean).join(' · '), to('/account/profile', 'See and change')),
    part('Family members', people.map(x => x.first_name).join(', '), to('/account/family', 'See your family')),
    h('section', {class: 'card'}, h('h2', {}, 'Login and security'), dl([['Email', a.email], ['Password', a.password_updated_at ? 'Last changed ' + instantLong(a.password_updated_at, tz) : 'Set']]), h('div', {class: 'btn-row'}, link('/password', {class: 'btn btn-outline btn-small'}, 'Change your password'), may('session.sign_out', btn('Sign out', () => logOut())))),
    card,
    part('Permissions', 'What a site or an app may use on your device.', notHere('button', {class: 'btn btn-outline btn-small'}, NOT_HERE.permissions, 'See permissions')),
    part('Insurance & ID cards', cards ? count(cards, 'plan') + ' in effect today' : 'No plan in effect today', to('/account/insurance', 'See your cards')),
    h('section', {class: 'card'}, h('h2', {}, 'Privacy'), h('p', {}, link('/privacy-choices', {class: 'ulink'}, 'Your privacy choices'), ' · ', link('/about/privacy', {class: 'ulink'}, 'How we handle your information')))));
}
