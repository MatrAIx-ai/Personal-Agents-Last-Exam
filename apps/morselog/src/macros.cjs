'use strict';
// The macro schedule: templates (energy and macros for a kind of day), which weekday uses which, and targets for single
// days. src/targets.cjs applies them; this module keeps the records.
const targets = require('./targets.cjs');
const {presets} = require('../data/macro-presets.json');
const {fail, copy, nextId, requireDate, isDate, addDays, today, log} = require('./common.cjs');

const {WEEKDAYS} = targets;
const PREVIEW_DAYS = 14, MAX_KCAL = 20000;
const fold = name => name.trim().toLocaleLowerCase('en-US');

const weekdaysOf = (schedule, id) => (schedule ? WEEKDAYS.filter(d => schedule.days[d] === id) : []);
function dayView(plan, date) {
  const t = plan(date);
  return {date, weekday: targets.weekdayOf(date), plan: t.plan, energy: t.energy, macros: t.macros, held: t.internal.held};
}
function list(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date), schedule = targets.scheduleOn(state, date), plan = targets.planner(state);
  const names = new Map(state.macro_templates.map(t => [t.id, t.name]));
  return {date, templates: state.macro_templates.filter(t => args.include_archived || t.status === 'active').map(t => ({...copy(t), weekdays: weekdaysOf(schedule, t.id)})),
    schedule: copy(schedule), schedules: copy([...state.macro_schedules].reverse()),
    day_targets: state.day_targets.filter(d => d.date >= date).sort((a, b) => (a.date < b.date ? -1 : 1))
      .map(d => ({date: d.date, template_id: d.template_id, name: d.template_id === null ? targets.USUAL.name : names.get(d.template_id)})),
    days: Array.from({length: PREVIEW_DAYS}, (_, i) => dayView(plan, addDays(date, i))), presets: copy(presets)};
}

function find(state, id) {
  const t = state.macro_templates.find(x => x.id === id);
  if (!t) fail('not_found', 'There is no such macro template.');
  if (t.status === 'archived') fail('invalid_state', 'This macro template is archived.');
  return t;
}
// The schedule versions and day targets that decide today or a later day (not a version replaced on its own first day).
function inUse(state, id, now) {
  const current = targets.scheduleOn(state, now);
  return {current: weekdaysOf(current, id).length ? current : null, later: state.macro_schedules.filter(s => s.effective_from > now && weekdaysOf(s, id).length && targets.scheduleOn(state, s.effective_from) === s),
    days: state.day_targets.filter(d => d.date >= now && d.template_id === id)};
}
const swap = (days, from, to) => Object.fromEntries(WEEKDAYS.map(d => [d, days[d] === from ? to : days[d]]));
function addSchedule(ctx, state, from, days) {
  const s = {id: nextId(state, 'schedule'), effective_from: from, created_at: ctx.virtual_now, days};
  state.macro_schedules.push(s);
  return s;
}

function saveTemplate(ctx, state, args) {
  const now = today(ctx, state), old = args.template_id === undefined ? null : find(state, args.template_id);
  const next = {name: (args.name ?? old?.name ?? '').trim(), kcal: args.kcal !== undefined ? args.kcal : old ? old.kcal : null,
    macros: args.macros !== undefined ? copy(args.macros) : old ? copy(old.macros) : null};
  if (!next.name) fail('invalid_arguments', 'A macro template needs a name.');
  if (next.kcal === null && next.macros === null) fail('invalid_arguments', 'A macro template sets energy, macros or both.');
  if (next.kcal !== null) { targets.checkEnergy(next.kcal); if (next.kcal > MAX_KCAL) fail('invalid_range', 'The energy target is at most 20,000 kcal.'); }
  if (next.macros) targets.checkMacros(next.macros);
  if (state.macro_templates.some(t => t !== old && t.status === 'active' && fold(t.name) === fold(next.name))) fail('duplicate_name', 'You already have a macro template with this name.');
  let t = old;
  if (old && JSON.stringify([old.kcal, old.macros]) === JSON.stringify([next.kcal, next.macros])) old.name = next.name;
  else {
    t = {id: nextId(state, 'macro_template'), ...next, status: 'active', created_at: ctx.virtual_now};
    state.macro_templates.push(t);
    if (old) {   // past days keep the old numbers; today and later follow the new ones
      const use = inUse(state, old.id, now);
      if (use.current) addSchedule(ctx, state, now, swap(use.current.days, old.id, t.id));
      for (const s of use.later) s.days = swap(s.days, old.id, t.id);
      for (const d of use.days) d.template_id = t.id;
      old.status = 'archived';
    }
  }
  log(ctx, 'morselog.macro_template_saved', {record_id: t.id});
  return {template: {...copy(t), weekdays: weekdaysOf(targets.scheduleOn(state, now), t.id)}};
}
function archiveTemplate(ctx, state, args) {
  const t = find(state, args.template_id), use = inUse(state, t.id, today(ctx, state));
  if (use.current || use.later.length || use.days.length) fail('invalid_state', 'The schedule or a day target still uses this template. Take it out there first.');
  t.status = 'archived';
  log(ctx, 'morselog.macro_template_archived', {record_id: t.id});
  return {template: {...copy(t), weekdays: []}};
}
function setSchedule(ctx, state, args) {
  const from = args.effective_from === undefined ? today(ctx, state) : requireDate(args.effective_from, 'effective date'), before = targets.scheduleOn(state, from);
  if (!Object.keys(args.days).length) fail('invalid_arguments', 'Give at least one weekday.');
  for (const id of Object.values(args.days)) if (id !== null) find(state, id);
  const s = addSchedule(ctx, state, from, Object.fromEntries(WEEKDAYS.map(d => [d, args.days[d] !== undefined ? args.days[d] : before ? before.days[d] : null])));
  log(ctx, 'morselog.macro_schedule_set', {record_id: s.id});
  return {schedule: copy(s)};
}
// One date: a template, its usual targets without any, or (template_id null) back to what the weekly schedule says.
function setDay(ctx, state, args) {
  if ((args.template_id !== undefined) === (args.usual === true)) fail('invalid_arguments', 'Choose a template, the usual targets or the weekly schedule for the day.');
  const date = requireDate(args.date), i = state.day_targets.findIndex(d => d.date === date);
  if (state.days.some(d => d.date === date && d.status === 'completed')) fail('day_completed', 'This day is completed; reopen it before changing it.');
  if (args.template_id === null && i < 0) fail('invalid_state', 'This day has no target of its own.');
  if (args.template_id) find(state, args.template_id);
  if (i >= 0) state.day_targets.splice(i, 1);
  if (args.template_id !== null) state.day_targets.push({id: nextId(state, 'day_target'), date, template_id: args.template_id ?? null, created_at: ctx.virtual_now});
  log(ctx, 'morselog.day_target_set', {date, cleared: args.template_id === null});
  return {day: dayView(targets.planner(state), date)};
}

function validate(d, {bad}) {
  const ids = new Set(d.macro_templates.map(t => t.id)), names = new Set(), dates = new Set();
  for (const t of d.macro_templates) {
    try { if (t.kcal !== null) targets.checkEnergy(t.kcal); if (t.macros) targets.checkMacros(t.macros); } catch (e) { bad('Macro template ' + t.id + ': ' + e.message); }
    if (t.kcal === null && t.macros === null) bad('Macro template ' + t.id + ' sets nothing.');
    if (t.status === 'active' && names.has(fold(t.name))) bad('Two active macro templates share a name.');
    if (t.status === 'active') names.add(fold(t.name));
  }
  for (const s of d.macro_schedules) {
    if (!isDate(s.effective_from)) bad('Macro schedule ' + s.id + ' has an invalid date.');
    if (Object.values(s.days).some(id => id !== null && !ids.has(id))) bad('Macro schedule ' + s.id + ' names an unknown template.');
  }
  for (const t of d.day_targets) {
    if (!isDate(t.date) || dates.has(t.date)) bad('Day target ' + t.id + ' has an invalid or repeated date.');
    if (t.template_id !== null && !ids.has(t.template_id)) bad('Day target ' + t.id + ' names an unknown template.');
    dates.add(t.date);
  }
}

module.exports = {list, saveTemplate, archiveTemplate, setSchedule, setDay, validate};
