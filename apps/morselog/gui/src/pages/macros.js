// Macro Scheduler (/more/macros): templates (energy and macros for a kind of day), which weekday uses which, and what the
// next two weeks look like, day by day. One read, morselog.macros.list.
import {h, icon, link, clear} from '../dom.js';
import {read} from '../bridge.js';
import {confirm, select, field, toast} from '../dialog.js';
import {num, grouped, dateNoYear, dateMedium, dateDay} from '../format.js';
import {pageForms, linkButton} from '../forms.js';
import {MACROS, WEEKDAYS, KCAL} from '../body-format.js';
import {openMacroTemplate} from '../dialogs/macro-template.js';
import {openDayTarget, templateText} from '../dialogs/day-target.js';
import {helpMark} from '../dialogs/answer.js';
import {pageForm} from '../typed.js';

const SOURCE = {day: 'chosen for this day', schedule: 'weekly schedule'};
const HELD = {energy: 'the energy target', macros: 'the macros', protein: 'protein', carbs: 'carbs', fat: 'fat'};

const andList = list => (list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0]);
// The energy shares of a macro split, as one bar of three parts.
function splitBar(m) {
  const kcal = MACROS.map(([id]) => (m.mode === 'percent' ? m[id] : m[id] * KCAL[id])), all = kcal.reduce((a, x) => a + x, 0) || 1;
  return h('span', {class: 'split-bar', 'aria-hidden': 'true'}, MACROS.map(([, , dot], i) => { const part = h('span', {class: dot}); part.style.width = (kcal[i] / all * 100).toFixed(1) + '%'; return part; }));
}

export async function macrosPage(ctx) {
  const o = await read('macros.list'), refresh = () => ctx.refresh(), form = pageForms(refresh);
  ctx.setToday(o.date);
  const names = new Map(o.templates.map(t => [t.id, t.name])), create = () => openMacroTemplate({presets: o.presets, done: refresh});

  // ---- templates ----
  const templates = h('section', {class: 'card templates-card'}), tf = form(() => templates);
  // Where a template decides today or a later day; the App archives it only when nothing does.
  const usesOf = t => {
    const days = s => WEEKDAYS.filter(([d]) => s.days[d] === t.id).map(([, name]) => name), now = o.schedule ? days(o.schedule) : [];
    return [now.length ? 'on ' + andList(now) + ' in the weekly schedule' : null, ...later.filter(s => days(s).length).map(s => 'on ' + andList(days(s)) + ' in the schedule from ' + dateDay(s.effective_from)),
      ...o.day_targets.filter(d => d.template_id === t.id).map(d => 'on ' + dateDay(d.date))].filter(Boolean);
  };
  const archive = async t => {
    const uses = usesOf(t);
    if (uses.length) return tf.error({code: 'invalid_state', message: '“' + t.name + '” is in use ' + andList(uses.length > 5 ? [...uses.slice(0, 4), (uses.length - 4) + ' more'] : uses) + '. Choose other targets there first, then archive it.'});
    if (!await confirm({title: 'Archive “' + t.name + '”?', text: 'Days that used it keep their targets, and you can no longer choose it.', yes: 'Archive'})) return;
    await tf.submit('macros.archive_template', {template_id: t.id}, async () => { toast('Template archived'); await refresh(); });
  };
  clear(templates, h('div', {class: 'card-head'}, h('div', {}, h('h2', {class: 'card-title card-title-lg'}, 'Templates'), h('p', {class: 'card-desc'}, 'Energy and macros for one kind of day: training, rest, a weekend.')),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: create}, icon('plus', 'icon inline-icon'), 'NEW TEMPLATE')), tf.el,
  o.templates.length ? h('ul', {class: 'template-list'}, o.templates.map(t => h('li', {class: 'template', dataset: {template: t.id}},
    h('div', {class: 'template-main'}, h('strong', {}, t.name), h('span', {}, templateText(t)), t.macros ? splitBar(t.macros) : null),
    h('span', {class: 'template-days'}, t.weekdays.length ? WEEKDAYS.filter(([d]) => t.weekdays.includes(d)).map(([, name]) => h('span', {class: 'badge badge-ok'}, name.slice(0, 3))) : h('span', {class: 'muted'}, 'Not in the schedule')),
    h('span', {class: 'template-act'}, linkButton('EDIT', () => openMacroTemplate({template: t, presets: o.presets, done: refresh}), 'Edit ' + t.name), linkButton('ARCHIVE', () => archive(t), 'Archive ' + t.name)))))
    : h('p', {class: 'list-empty'}, 'No templates yet. Create one, then give it to the weekdays that need it.'));

  // ---- the week ----
  const week = h('section', {class: 'card week-card'}), wf = form(() => week);
  const picks = Object.fromEntries(WEEKDAYS.map(([d, name]) => [d, select([['', 'Your usual targets'], ...o.templates.map(t => [t.id, t.name])], o.schedule?.days[d] || '', {'aria-label': name})]));
  const from = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Schedule starts on', value: o.date}), touched = new Set();
  // The schedule in effect on a date: `schedules` lists the latest saved first.
  const scheduleOn = date => o.schedules.filter(s => s.effective_from <= date).reduce((a, s) => (!a || s.effective_from > a.effective_from ? s : a), null);
  // Another start date shows the schedule of that date, except on the weekdays already changed here.
  from.addEventListener('change', () => { const s = scheduleOn(from.value || o.date); for (const [d] of WEEKDAYS) if (!touched.has(d)) picks[d].value = s?.days[d] || ''; });
  for (const [d] of WEEKDAYS) picks[d].addEventListener('change', () => touched.add(d));
  const daysText = s => { const used = WEEKDAYS.filter(([d]) => s.days[d]); return used.length ? used.map(([d, name]) => name.slice(0, 3) + ' ' + (names.get(s.days[d]) || 'an archived template')).join(', ') : 'no weekday has a template'; };
  const later = o.schedules.filter(s => s.effective_from > o.date && scheduleOn(s.effective_from) === s).sort((a, b) => a.effective_from.localeCompare(b.effective_from));
  const saveWeek = days => wf.submit('macros.set_schedule', {days, ...(from.value ? {effective_from: from.value} : {})}, async () => { toast('Weekly schedule saved from ' + dateMedium(from.value || o.date)); await refresh(); });
  clear(week, h('h2', {class: 'card-title card-title-lg'}, 'Weekly Schedule'),
    h('p', {class: 'card-desc'}, 'Give a weekday a template and it uses those targets every week. The other days keep ', link('/targets', {}, 'your usual targets'), '.'),
    h('div', {class: 'week-grid'}, WEEKDAYS.map(([d, name]) => field(name, picks[d]))), wf.el,
    h('div', {class: 'week-foot'}, field('Starts on', from), h('button', {type: 'button', class: 'btn btn-primary', onclick: () => {
      const days = Object.fromEntries(WEEKDAYS.map(([d]) => [d, picks[d].value || null]));
      const now = scheduleOn(from.value || o.date);
      if (WEEKDAYS.every(([d]) => days[d] === (now?.days[d] ?? null))) return wf.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'});
      return saveWeek(days);
    }}, 'SAVE SCHEDULE'), o.schedules.some(s => Object.values(s.days).some(Boolean)) ? linkButton('CLEAR THE WEEK', async () => {
      if (await confirm({title: 'Clear the weekly schedule?', text: 'From ' + dateMedium(from.value || o.date) + ' every weekday uses your usual targets. Earlier days stay as they were.', yes: 'Clear'})) await saveWeek(Object.fromEntries(WEEKDAYS.map(([d]) => [d, null])));
    }) : null),
    later.map(s => h('p', {class: 'banner banner-info'}, h('span', {}, h('strong', {}, 'From ' + dateMedium(s.effective_from) + ' '), 'the schedule changes: ' + daysText(s) + '.'))),
    o.schedules.length ? h('details', {class: 'advanced'}, h('summary', {}, 'Schedule history (' + o.schedules.length + ')'), h('ul', {class: 'plain-list'}, o.schedules.map(s =>
      h('li', {}, h('strong', {}, 'From ' + dateDay(s.effective_from)), ': ' + daysText(s))))) : null);

  pageForm('week', week);

  // ---- the next days ----
  const change = d => openDayTarget({refresh, view: {date: d.date, targets: {plan: d.plan}, energy: {target: d.energy.kcal}, macros: Object.fromEntries(MACROS.map(([id]) => [id, {target: d.macros ? d.macros.grams[id] : null}]))}});
  const ahead = h('section', {class: 'card days-card'}, h('h2', {class: 'card-title card-title-lg'}, 'The Next Two Weeks'),
    h('p', {class: 'card-desc'}, 'What each day aims for. A single day can have its own template.'),
    h('div', {class: 'table-scroll'}, h('table', {class: 'data-table days-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Day'), h('th', {}, 'Targets'), h('th', {class: 'num'}, 'Energy'),
      MACROS.map(([, label]) => h('th', {class: 'num'}, label)), h('th', {class: 'act'}, ''))),
    h('tbody', {}, o.days.map(d => h('tr', {dataset: {date: d.date}}, h('td', {}, link('/diary/' + d.date, {}, dateNoYear(d.date)), d.date === o.date ? h('span', {class: 'badge badge-ok'}, 'Today') : null),
      h('td', {}, d.plan ? [h('strong', {}, d.plan.name), h('span', {class: 'muted'}, ' · ' + SOURCE[d.plan.source])] : h('span', {class: 'muted'}, 'Your usual targets'),
        d.held.length ? h('span', {class: 'held'}, icon('professional', 'icon tiny-icon'), 'A professional’s limit holds ' + d.held.map(x => HELD[x]).join(' and ')) : null),
      h('td', {class: 'num'}, d.energy.kcal === null ? '–' : grouped(d.energy.kcal) + ' kcal'), MACROS.map(([id, label]) => h('td', {class: 'num', 'data-label': label}, d.macros && d.macros.grams[id] !== null ? num(d.macros.grams[id], 0) + ' g' : '–')),
      h('td', {class: 'act'}, linkButton('CHANGE', () => change(d), 'Change the targets of ' + dateMedium(d.date)))))))),
    o.day_targets.some(d => d.date > o.days[13].date) ? h('p', {class: 'form-note'}, 'Later days with their own template: ', o.day_targets.filter(d => d.date > o.days[13].date).map(d => dateDay(d.date) + ' (' + d.name + ')').join(', ') + '.') : null);

  return {title: 'Macro Scheduler', node: h('div', {class: 'macros-page'}, h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Macro Scheduler', helpMark('weekday-macros', 'the Macro Scheduler')),
    h('p', {class: 'page-desc'}, 'Eat differently on different days: give weekdays, or a single date, their own energy and macro targets.'))), week, templates, ahead)};
}
