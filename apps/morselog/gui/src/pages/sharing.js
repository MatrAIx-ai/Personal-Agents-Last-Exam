// Sharing (/more/sharing) and the preview of what one professional sees (/more/sharing/preview/<id>?date=…&tab=…).
// Reads morselog.shares.list and proposals.list; the preview reads morselog.shares.preview alone and shows nothing else.
import {h, icon, link, onDay, plainClick, stackable} from '../dom.js';
import {read, writeForm} from '../bridge.js';
import {errorText, MEALS, NUTRIENT_GROUPS, SET_BY, DAY_STATUS, GLUCOSE_CONTEXT} from '../meta.js';
import {timeChart} from '../charts.js';
import {toast} from '../dialog.js';
import {addDays, atLeast, dateDay, dateMedium, dateNoYear, foodName, grouped, instant, instantDay, isDate, isMass, num} from '../format.js';
import {SCOPES, STATUS, accessText, avatar, daysText, isOpen, limitText, openDecision, openEndShare, openRecipeText, openShare, roleName, scopeLabels} from '../dialogs/share.js';
import {goldCard, helpMark, openAnswer} from '../dialogs/answer.js';

const button = (label, onclick, cls = 'btn btn-small', more = {}) => h('button', {type: 'button', class: cls, onclick, ...more}, label);
// An invitation taken back before it was answered never gave access, so it is not called an ended share.
const withdrawn = share => share.status === 'revoked' && share.responded_at === null;
const statusBadge = share => h('span', {class: 'badge ' + STATUS[share.status][1]}, withdrawn(share) ? 'Withdrawn' : STATUS[share.status][0]);
const chips = labels => h('ul', {class: 'share-chips'}, labels.map(l => h('li', {}, l)));
const sectionCard = (id, title, about, action, ...body) => h('section', {class: 'card share-card', id}, h('div', {class: 'card-head'}, h('h2', {class: 'card-title card-title-lg'}, title), action),
  h('p', {class: 'card-desc'}, about), body);
const none = text => h('p', {class: 'share-none'}, text);

function shareRow(share, list, refresh) {
  const kinds = list.biometric_kinds, open = isOpen(share);
  const when = share.status === 'invited' ? 'Invited ' + instantDay(share.invited_at) + ', no answer yet' : share.status === 'active' ? 'Accepted ' + instantDay(share.responded_at)
    : share.status === 'declined' ? 'Declined ' + instantDay(share.responded_at) : withdrawn(share) ? 'Invited ' + instantDay(share.invited_at) + ', withdrawn ' + instantDay(share.revoked_at) + ' before an answer' : share.status === 'revoked' ? 'Ended ' + instantDay(share.revoked_at) : null;
  const history = h('details', {class: 'share-history'}, h('summary', {}, 'History and Mail notices (' + share.notices.length + ')'),
    h('div', {class: 'share-history-cols'},
      h('div', {}, h('h4', {class: 'mini-title'}, 'What was shared'), h('ol', {class: 'share-versions'}, share.versions.slice().reverse().map(v => h('li', {},
        h('strong', {}, instantDay(v.created_at)), h('span', {}, scopeLabels(v, kinds).join('; ') + '. ' + daysText(v) + ', until ' + dateDay(v.expires_on) + '.'))))),
      h('div', {}, h('h4', {class: 'mini-title'}, 'Notices written'), share.notices.length ? h('ul', {class: 'share-versions'}, share.notices.slice().reverse().map(n => h('li', {},
        h('strong', {}, n.title), h('span', {}, n.text), h('span', {class: 'muted'}, instant(n.at))))) : none('No notice was written for this share.'))));
  return h('li', {class: 'share-row', dataset: {share: share.id, status: share.status}}, avatar(share.person.name),
    h('div', {class: 'share-main'}, h('p', {class: 'share-name'}, h('strong', {}, share.person.name), h('span', {class: 'muted'}, roleName(share.role)), statusBadge(share)),
      chips(scopeLabels(share, kinds)), h('p', {class: 'share-when'}, [daysText(share), accessText(share), when].filter(Boolean).join(' · ')), history),
    open ? h('div', {class: 'share-actions'}, link('/more/sharing/preview/' + share.id, {class: 'btn btn-small', 'aria-label': 'Preview what ' + share.person.name + ' sees'}, 'Preview'),
      button('Change', () => openShare({list, share, refresh}), undefined, {'aria-label': 'Change what ' + share.person.name + ' sees'}),
      button(share.status === 'invited' ? 'Withdraw' : 'End access', () => openEndShare({share, refresh}), 'btn btn-small btn-danger-ghost')) : null);
}

function proposalRow(p, today, refresh) {
  const pending = p.status === 'pending';
  return h('li', {class: 'share-row proposal-row', tabindex: pending ? '-1' : null, dataset: {proposal: p.id, status: p.status}}, avatar(p.person.name),
    h('div', {class: 'share-main'}, h('p', {class: 'share-name'}, h('strong', {}, p.nutrient_name + ': ' + limitText(p, p.unit)),
      h('span', {class: 'badge ' + (pending ? 'badge-override' : p.status === 'accepted' ? 'badge-ok' : 'badge-muted')}, {pending: 'Waiting for you', accepted: 'Accepted', declined: 'Declined'}[p.status])),
      h('p', {class: 'share-when'}, [p.person.name + ', ' + roleName(p.role).toLowerCase(), 'received ' + instant(p.received_at), pending ? 'would start ' + dateDay(p.starts_on) : p.status === 'accepted' ? (p.starts_on > today ? 'starts ' : 'started ') + dateDay(p.starts_on) : null].filter(Boolean).join(' · ')),
      pending ? h('p', {class: 'share-when'}, 'Your target now: ' + (p.current ? limitText(p.current, p.unit) : 'not set')) : null,
      p.note ? h('blockquote', {class: 'share-quote'}, p.note) : null,
      p.decision_note ? h('p', {class: 'share-when'}, 'Your note, ' + instantDay(p.decided_at) + ': ' + p.decision_note) : !pending ? h('p', {class: 'share-when'}, 'Decided ' + instantDay(p.decided_at)) : null),
    pending ? h('div', {class: 'share-actions'}, button('Accept', () => openDecision({proposal: p, accept: true, refresh}), 'btn btn-small btn-primary', {'aria-label': 'Accept the ' + p.nutrient_name + ' target'}),
      button('Decline', () => openDecision({proposal: p, accept: false, refresh}), undefined, {'aria-label': 'Decline the ' + p.nutrient_name + ' target'}))
      : p.target_version_id ? h('div', {class: 'share-actions'}, link('/targets', {class: 'link-btn'}, 'SEE TARGETS')) : null);
}

export async function sharingPage(ctx) {
  const list = await read('shares.list', {}), {proposals} = await read('proposals.list', {}), refresh = () => ctx.refresh();
  const open = list.shares.filter(isOpen), past = list.shares.filter(s => !isOpen(s)), waiting = proposals.filter(p => p.status === 'pending'), decided = proposals.filter(p => p.status !== 'pending');
  const rows = items => h('ul', {class: 'share-list'}, items.map(s => shareRow(s, list, refresh)));

  const form = writeForm(), researchError = h('p', {class: 'inline-error', role: 'alert', hidden: true});
  const research = h('input', {type: 'checkbox', role: 'switch', class: 'switch', id: 'research-switch', checked: list.research_opt_in, onchange: async () => {
    const wanted = research.checked;
    research.disabled = true;
    try { await form.submit('settings.update', {research_opt_in: wanted}); toast(wanted ? 'Noted: you would take part' : 'Noted: you would not take part'); await refresh(); }
    catch (e) {
      research.checked = !wanted; research.disabled = false; researchError.hidden = false; researchError.dataset.code = e.code;
      researchError.replaceChildren(errorText(e), ' ', button('Reload', refresh, 'link-btn'));
    }
  }});

  const node = h('div', {class: 'sharing-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Sharing', helpMark('invite', 'sharing with a professional')),
      h('p', {class: 'page-desc'}, 'Your diary is private. Nobody can read it until you invite them here and they accept, and you choose what each person sees.'))),
    goldCard({picture: 'gold-sharing', title: 'Good recipes travel', text: 'With Gold, friends find your recipes in their own search. Here a recipe is passed on as text.'}),
    waiting.length ? h('div', {class: 'banner banner-info share-waiting'}, icon('professional', 'banner-icon'), h('p', {}, h('strong', {class: 'banner-title'},
      waiting.length === 1 ? waiting[0].person.name + ' proposed a new target' : waiting.length + ' proposed targets are waiting'), 'Nothing changes until you accept.'),
      h('button', {type: 'button', class: 'btn', onclick: () => { const row = node.querySelector('.proposal-row[data-status="pending"]'); row.scrollIntoView({block: 'center'}); row.focus({preventScroll: true}); }}, 'Review')) : null,
    sectionCard('friends', 'Friends', 'Pass a recipe on to someone who keeps a diary too.', button('+ ADD A FRIEND', () => openAnswer('friend', {act: ['SHARE A RECIPE', openRecipeText]}), 'btn btn-text'),
      none('Connecting with friends is not available here. A recipe can be passed on as text.'), h('div', {class: 'dash-actions'}, button('SHARE A RECIPE', openRecipeText, 'btn'))),
    sectionCard('professionals', 'Professionals', 'Dietitians, clinicians and coaches you have invited to read part of your diary.', button('+ FIND A PROFESSIONAL', () => openShare({list, refresh}), 'btn btn-text'),
      open.length ? rows(open) : none('Nobody can read your diary right now.'),
      past.length ? h('details', {class: 'share-past'}, h('summary', {}, 'Past shares (' + past.length + ')'), rows(past)) : null),
    sectionCard('proposals', 'Proposed Targets', 'Changes to your targets that a professional suggests. You decide on each one.', null,
      proposals.length ? h('ul', {class: 'share-list'}, [...waiting, ...decided].map(p => proposalRow(p, list.today, refresh))) : none('No proposals so far.')),
    sectionCard('research', 'Research', 'Would you let researchers use your records with your name removed?', null,
      h('label', {class: 'share-switch-row', for: 'research-switch'}, research, h('span', {}, 'Yes, I would take part')), researchError,
      h('p', {class: 'form-note'}, 'This only records your answer. There is no study at the moment, and no record leaves Morselog either way.')),
    sectionCard('connected-apps', 'Connected Apps', 'Other apps on this device and what they get from Morselog.', null,
      h('ul', {class: 'share-list'}, h('li', {class: 'share-row'}, icon('mail', 'food-icon-lg'), h('div', {class: 'share-main'}, h('p', {class: 'share-name'}, h('strong', {}, 'Mail'), h('span', {class: 'badge badge-ok'}, 'Notices only')),
        h('p', {class: 'share-when'}, 'Receives the notices listed under each share above: invitations, changes, ended access and proposed targets. It cannot open your diary. Whether a notice arrived is recorded in Mail, not here.'))),
      h('li', {class: 'share-row'}, icon('assistant', 'food-icon-lg'), h('div', {class: 'share-main'}, h('p', {class: 'share-name'}, h('strong', {}, 'Your assistant'), h('span', {class: 'badge badge-ok'}, 'Acts for you')),
        h('p', {class: 'share-when'}, 'An assistant you let work for you reads and writes the same diary. Its changes appear here like your own.'))))));
  return {title: 'Sharing', node, list};
}

// ---- preview ----
// What was eaten, in one cell: the amount as logged and what it weighs.
const eaten = f => num(f.amount, 2) + ' ' + f.unit + (isMass(f.unit) ? '' : f.grams === null ? ' (weight not listed)' : ' (' + num(f.grams, 1) + ' g)');
const context = c => (c ? ', ' + (GLUCOSE_CONTEXT.find(x => x[0] === c)?.[1] || c).toLowerCase() : '');
const readingText = r => (r.kind === 'blood_pressure' ? r.values.systolic + '/' + r.values.diastolic + ' ' + r.unit + (r.values.pulse ? ', pulse ' + r.values.pulse : '') : num(Object.values(r.values)[0], 2) + ' ' + r.unit) + context(r.context);
const table = (heads, rows, cls = '') => {
  const t = h('table', {class: 'data-table ' + cls}, h('thead', {}, h('tr', {}, heads.map(([name, c]) => h('th', {class: c || ''}, name)))), h('tbody', {}, rows));
  return h('div', {class: 'table-scroll'}, cls === 'preview-foods' ? stackable(t) : t);
};
const card = (id, title, ...body) => h('section', {class: 'card preview-card', id}, h('h2', {class: 'card-title'}, title), body);

function mealTable(day) {
  const g = x => (x === null ? '–' : num(x, 1) + ' g');
  const rows = MEALS.flatMap(meal => {
    const foods = day.meals[meal.id];
    return foods.length ? [h('tr', {class: 'group-row'}, h('th', {colspan: '6'}, meal.name)), ...foods.map(f => h('tr', {}, h('td', {}, foodName(f.name)), h('td', {}, eaten(f)),
      h('td', {class: 'num'}, f.energy === null ? '–' : grouped(f.energy) + ' kcal'), h('td', {class: 'num'}, g(f.protein)), h('td', {class: 'num'}, g(f.carbs)), h('td', {class: 'num'}, g(f.fat))))] : [];
  });
  return rows.length ? table([['Food'], ['Amount'], ['Energy', 'num'], ['Protein', 'num'], ['Carbs', 'num'], ['Fat', 'num']], rows, 'preview-foods') : none('No food was logged on this day.');
}
// Amounts (diary scope) and limits (targets scope) in one table, by nutrient group; each part only when it is shared.
function nutrientCard(p, tab, onTab) {
  const totals = p.day && p.day.totals, limits = p.targets && new Map(p.targets.limits.map(l => [l.nutrient, l]));
  const cell = (x, digits = 1) => h('td', {class: 'num'}, x === null || x === undefined ? '–' : grouped(x, digits));
  function row(n) {
    const l = limits && limits.get(n.id), value = totals ? totals.nutrients[n.id] : null, absent = totals ? totals.missing[n.id] : 0;
    if (n.id === 'energy') return h('tr', {}, h('td', {}, 'Energy'), totals ? cell(totals.nutrients.energy, 0) : null, limits ? (p.targets.energy_kcal === null ? h('td', {colspan: '3', class: 'muted'}, 'No target set') : h('td', {colspan: '2', class: 'num'}, 'Target ' + grouped(p.targets.energy_kcal))) : null, limits && p.targets.energy_kcal !== null ? h('td', {}) : null, h('td', {}, 'kcal'));
    if ((value === null || value === undefined) && !(l && (l.minimum !== null || l.maximum !== null || l.withheld))) return null;
    return h('tr', {dataset: {nutrient: n.id}}, h('td', {class: n.indent ? 'indent-' + n.indent : ''}, n.name, h('span', {class: 'phone-unit muted'}, ' ' + n.unit)), totals ? h('td', {class: 'num', title: absent && value !== null ? absent + ' of the day’s foods do not report it' : null}, value === null || value === undefined ? '–' : atLeast(grouped(value, 1), totals.lacking?.[n.id])) : null,
      limits ? (l && l.withheld ? h('td', {colspan: '3', class: 'muted'}, 'Follows body weight, which is not shared') : [cell(l && l.minimum), cell(l && l.maximum), h('td', {}, l && l.set_by ? (l.set_by === 'self' ? p.owner_name : SET_BY[l.set_by]) : '',
        l && l.override ? h('span', {class: 'badge badge-override'}, 'override') : null)]) : null, h('td', {}, n.unit));
  }
  const group = NUTRIENT_GROUPS.find(g => g.id === tab) || NUTRIENT_GROUPS[0], rows = group.rows.filter(r => !r.derived).map(row).filter(Boolean);
  const macros = p.targets && p.targets.macros;
  return card('preview-nutrients', totals && limits ? 'Nutrients and Targets' : totals ? 'Nutrients' : 'Targets',
    macros ? h('p', {class: 'card-desc'}, 'Macro split: ' + ['protein', 'carbs', 'fat'].map(k => num(macros[k], 0) + (macros.mode === 'percent' ? '% ' : ' g ') + k).join(', ') + '.') : null,
    h('div', {class: 'tabs', role: 'tablist', 'aria-label': 'Nutrient groups'}, NUTRIENT_GROUPS.map(g => h('button', {type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(g === group), onclick: () => onTab(g.id)}, g.name))),
    rows.length ? table([['Nutrient'], ...(totals ? [['Amount', 'num']] : []), ...(limits ? [['Minimum', 'num'], ['Maximum', 'num'], ['Set by', 'limit-by']] : []), ['Unit']], rows, 'preview-limits') : none('Nothing in this group for this day.'));
}

export async function previewPage(ctx) {
  const asked = ctx.query.get('date'), id = ctx.params.id;
  let p, refused = false;
  try { p = await read('shares.preview', {grant_id: id, ...(isDate(asked) ? {date: asked} : {})}); }
  catch (e) {
    if (e.code === 'invalid_date_range') { refused = true; p = await read('shares.preview', {grant_id: id}); }
    else if (e.code === 'not_found') return {title: 'Share not found', node: h('div', {class: 'page-plain'}, h('h1', {class: 'page-title'}, 'Share not found'),
      h('p', {class: 'page-desc'}, 'There is no share at this address.'), link('/more/sharing', {class: 'btn btn-primary'}, 'Back to Sharing'))};
    else throw e;
  }
  const {share} = p, who = share.person.name, has = s => share.scopes.includes(s), path = '/more/sharing/preview/' + share.id;
  const tab = NUTRIENT_GROUPS.some(g => g.id === ctx.query.get('tab')) ? ctx.query.get('tab') : 'general';
  const at = (date, t = tab) => { const q = String(new URLSearchParams({...(date ? {date} : {}), ...(t !== 'general' ? {tab: t} : {})})); return path + (q ? '?' + q : ''); };
  const state = {now: who + ' can open this page of your diary now.', once_accepted: who + ' has not accepted yet. This is what they would see.',
    none: 'This share is ' + STATUS[share.status][0].toLowerCase() + ', so ' + who + ' sees nothing.'}[p.access];
  const hidden = SCOPES.filter(([s]) => !has(s)).map(x => x[1].toLowerCase()), weightHidden = has('biometrics') && share.biometric_kinds !== null && !share.biometric_kinds.includes('weight');
  const head = [link('/more/sharing', {class: 'back-link'}, icon('chevron-left', 'icon inline-icon'), 'Back to Sharing'),
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'What ' + who + ' Sees'), h('p', {class: 'page-desc'}, daysText(share) + (accessText(share) ? '. ' + accessText(share) : '') + '.')), statusBadge(share)),
    h('div', {class: 'banner ' + (p.access === 'now' ? 'banner-done' : 'banner-info')}, icon(p.access === 'none' ? 'lock' : 'professional', 'banner-icon'), h('p', {}, h('strong', {class: 'banner-title'}, state),
      p.access === 'none' ? 'Invite them again to share with them.' : 'Left out: ' + [...hidden, ...(weightHidden ? ['measurements you did not pick'] : []), 'your reasons, profile and goals'].join('; ') + '.'))];
  if (!p.visible) return {title: 'What ' + who + ' sees', node: h('div', {class: 'preview-page'}, head, p.access === 'none' ? null : none('The first shared day, ' + dateDay(share.from) + ', has not come yet.'))};

  const inside = d => d >= p.visible.from && d <= p.visible.to, limits = dateDay(p.visible.from) + (p.visible.from === p.visible.to ? '' : ' to ' + dateDay(p.visible.to));
  const outside = h('p', {class: 'inline-error preview-outside', role: 'alert', hidden: true}), say = d => { outside.textContent = who + ' cannot see ' + dateDay(d) + '. The days in this share so far: ' + limits + '.'; outside.hidden = false; };
  const jump = onDay(h('input', {type: 'date', 'aria-label': 'Go to a day', value: p.date, min: p.visible.from, max: p.visible.to}), d => { if (inside(d)) ctx.change(path, {date: d}); else say(d); });
  if (refused) { ctx.replace(at(null)); say(asked); }
  const step = (n, label, name) => {
    const d = addDays(p.date, n);
    return inside(d) ? link(at(d), {class: 'icon-btn', 'aria-label': label, onclick: ev => {
      if (!plainClick(ev)) return;
      ev.preventDefault();      // from the day in the address, which an earlier press may have moved already
      const next = addDays(ctx.asked(path).get('date') || p.date, n);
      if (inside(next)) ctx.change(path, {date: next});
    }}, icon(name)) : h('span', {class: 'icon-btn preview-edge', 'aria-hidden': 'true'});
  };
  const cards = [];
  if (p.day) cards.push(card('preview-diary', 'Food Diary', h('p', {class: 'card-desc'}, grouped(p.day.totals.nutrients.energy ?? 0) + ' kcal from ' + p.day.totals.entries + (p.day.totals.entries === 1 ? ' food' : ' foods') + '. Day ' + DAY_STATUS[p.day.status].toLowerCase() + '.'), mealTable(p.day)));
  if (p.day || p.targets) cards.push(nutrientCard(p, tab, t => ctx.change(path, {tab: t === 'general' ? '' : t})));
  const span = dateDay(p.period.from) + ' to ' + dateDay(p.period.to);
  if (p.energy_by_day) cards.push(card('preview-energy', 'Energy Eaten, ' + span, timeChart({kind: 'columns', from: p.period.from, to: p.period.to, unit: 'kcal', label: 'Energy eaten per day, ' + span,
    series: [{name: 'Energy', color: 1, points: p.energy_by_day.map(d => ({date: d.date, value: d.entries ? d.energy : null}))}]})));
  if (p.readings) cards.push(card('preview-readings', 'Biometrics, ' + span, p.readings.length ? table([['When'], ['Measurement'], ['Value']], p.readings.slice().reverse().map(r => h('tr', {}, h('td', {}, instant(r.taken_at)), h('td', {}, r.name), h('td', {}, readingText(r))))) : none('No reading of a shared kind in these days.')));
  const burned = !!p.exercise && p.exercise.some(x => x.kcal !== null);
  if (p.exercise) cards.push(card('preview-exercise', 'Exercise, ' + span, p.exercise.length ? table([['Day'], ['Activity'], ['Time', 'num'], ...(burned ? [['Burned', 'num']] : [])], p.exercise.slice().reverse().map(x => h('tr', {}, h('td', {}, dateNoYear(x.date)), h('td', {}, x.name),
    h('td', {class: 'num'}, num(x.minutes, 0) + ' min'), burned ? h('td', {class: 'num'}, x.kcal === null ? h('span', {class: 'muted'}, 'not shown') : grouped(x.kcal) + ' kcal') : null))) : none('No exercise in these days.'),
    p.exercise.some(x => x.kcal === null) ? h('p', {class: 'form-note'}, 'Burned energy is worked out from body weight, which is not shared, so it is not shown.') : null));
  if (p.notes) cards.push(card('preview-notes', 'Day Notes, ' + span, p.notes.length ? h('ul', {class: 'share-versions'}, p.notes.slice().reverse().map(n => h('li', {}, h('strong', {}, dateMedium(n.date)), h('span', {class: 'preview-note'}, n.text)))) : none('No notes in these days.')));
  const node = h('div', {class: 'preview-page'}, head,
    h('div', {class: 'preview-days card'}, step(-1, 'Previous day', 'chevron-left'), h('strong', {}, dateMedium(p.date)), step(1, 'Next day', 'chevron-right'), h('span', {class: 'spacer'}),
      h('label', {class: 'preview-jump'}, h('span', {class: 'muted'}, 'Go to'), jump), outside),
    cards);
  return {title: 'What ' + who + ' sees', node};
}
