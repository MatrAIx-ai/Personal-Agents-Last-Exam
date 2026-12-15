'use strict';
// Day writes (W2-W4): pick, confirm, set_autopilot, skip, unskip, set_office. Check order (DESIGN §2): day_locked, company_closed,
// not_published, the tool's own codes, budget last. Every change records its actor; the autopilot acts as system/autopilot with
// the caller's ID.
const c = require('./common.cjs');
const cal = require('./calendar.cjs');
const derive = require('./derive.cjs');
const budget = require('./budget.cjs');
const autopilot = require('./autopilot.cjs');
const v = require('./views.cjs');
const areas = require('./areas.cjs');

function openDay(ctx, data, id) {
  const nowMs = c.now(ctx), found = c.find(data.days, 'day_id', id);
  if (found && cal.locked(found, nowMs)) c.fail('day_locked', c.longDate(found.date) + ' is locked since its cutoff ' + found.cutoff_at + '.');
  if (!found && !c.dateOfId(id, 'day')) c.fail('not_published', 'Day ' + String(id).slice(0, 100) + ' is not a day ID like day-2026-12-03.');
  return {day:areas.area('reads').dayOf(data, id), nowMs, at:c.isoLocal(nowMs)};
}
const notSkipped = day => {if (day.skipped) c.fail('day_skipped', c.longDate(day.date) + ' is skipped; unskip it first.');};
const out = (data, day, nowMs) => ({id:day.day_id, day:v.dayView(data, day, nowMs)});
const dishes = lines => lines.map(l => l.dish_id).join(', ');
// Whether every line is on the day's menu at an office.
function served(data, officeId, date, lines) {
  const menu = cal.menuOf(data, officeId, date), ix = c.index(data);
  return !!menu && lines.every(l => {const d = ix.dish.get(l.dish_id); return d && menu.restaurant_ids.includes(d.restaurant_id) && !menu.dishCancelled.has(l.dish_id);});
}

// Pick lines (DESIGN §2): per line not_found, not_on_menu, dish_unavailable, invalid_options; then one main plus up to two others,
// distinct dishes, one restaurant (invalid_lines).
function checkLines(data, day, raw) {
  const badLines = msg => c.fail('invalid_lines', msg);
  if (!Array.isArray(raw) || !raw.length || raw.length > 3) badLines('A lunch is one main plus up to two side, drink or dessert lines.');
  const menu = cal.menuOf(data, day.office_id, day.date), ix = c.index(data);
  if (!menu) c.fail('not_published', 'No menu is published for ' + c.longDate(day.date) + ' at ' + day.office_id + '.');
  const lines = raw.map(l => {
    if (!l || typeof l.dish_id !== 'string') badLines('Every line needs a dish_id.');
    const dish = ix.dish.get(l.dish_id);
    if (!dish) c.fail('not_found', 'Dish ' + l.dish_id + ' does not exist.');
    const rev = derive.revisionOn(dish, day.date);
    if (!rev || !menu.restaurant_ids.includes(dish.restaurant_id) || menu.dishCancelled.has(dish.dish_id)) {
      c.fail('not_on_menu', rev ? rev.name + ' is not on the ' + c.longDate(day.date) + ' menu at this office.' : l.dish_id + ' is not served on ' + day.date + '.');
    }
    if (!rev.available) c.fail('dish_unavailable', rev.name + ' is not available on ' + c.longDate(day.date) + '.');
    const options = l.options || [];
    derive.configure(data, dish, day.date, options);
    return {line:{dish_id:dish.dish_id, options:[...options]}, course:rev.course, restaurant_id:dish.restaurant_id};
  });
  if (lines.filter(x => x.course === 'main').length !== 1) badLines('A lunch has exactly one main.');
  if (new Set(lines.map(x => x.line.dish_id)).size !== lines.length) badLines('Each dish can appear once.');
  if (new Set(lines.map(x => x.restaurant_id)).size !== 1) badLines('All lines come from one restaurant.');
  return lines.map(x => x.line);
}

const ops = {
  'days.pick'(ctx, data, args, by) {
    const {day, nowMs, at} = openDay(ctx, data, args.id);
    notSkipped(day);
    const lines = checkLines(data, day, args.lines);
    budget.checkSelection(data, day, lines);
    day.selection = {lines, source:'pick', set_at:at, by:c.copy(by)};
    day.suggestion = null;
    c.record(day, at, 'picked', by, dishes(lines));
    return out(data, day, nowMs);
  },
  'days.confirm'(ctx, data, args, by) {
    const {day, nowMs, at} = openDay(ctx, data, args.id);
    notSkipped(day);
    if (!day.suggestion) c.fail('nothing_to_confirm', c.longDate(day.date) + ' has no suggestion to confirm' + (day.selection ? '; its lunch is already chosen.' : '.'));
    const lines = c.copy(day.suggestion.lines);
    budget.checkSelection(data, day, lines);
    day.selection = {lines, source:'confirm', set_at:at, by:c.copy(by)};
    day.suggestion = null;
    c.record(day, at, 'confirmed', by, dishes(lines));
    return out(data, day, nowMs);
  },
  // Off: the selection becomes a "don't order" suggestion. On: a still-eligible suggestion becomes the autopilot's selection, else the
  // autopilot applies; her own pick or confirm stays (DESIGN §5). A skipped day only switches (unskip applies the autopilot).
  'days.set_autopilot'(ctx, data, args, by) {
    const {day, nowMs, at} = openDay(ctx, data, args.id), on = args.on === true, sys = c.systemBy('autopilot', by.id);
    if (day.autopilot === on) {
      c.record(day, at, on ? 'autopilot_on' : 'autopilot_off', by, 'unchanged');
      return out(data, day, nowMs);
    }
    day.autopilot = on;
    c.record(day, at, on ? 'autopilot_on' : 'autopilot_off', by);
    if (day.skipped) return out(data, day, nowMs);
    if (!on) {
      if (day.selection) {
        day.suggestion = {lines:day.selection.lines, set_at:at, by:c.copy(by)};
        day.selection = null;
      }
    } else if (day.selection) {
      // her own pick or confirm stays; switching on only flips the switch
    } else if (day.suggestion && autopilot.stillEligible(data, day)) {
      day.selection = {lines:day.suggestion.lines, source:'autopilot', set_at:at, by:sys};
      day.suggestion = null;
      c.record(day, at, 'auto_picked', sys, dishes(day.selection.lines));
    } else autopilot.apply(data, day, at, sys);
    return out(data, day, nowMs);
  },
  'days.skip'(ctx, data, args, by) {
    const {day, nowMs, at} = openDay(ctx, data, args.id);
    if (day.skipped) c.fail('already_skipped', c.longDate(day.date) + ' is already skipped.');
    const was = day.selection || day.suggestion;
    day.skipped = true;
    day.note = args.note === undefined ? null : args.note;
    day.selection = null;
    day.suggestion = null;
    c.record(day, at, 'skipped', by, was ? 'cleared ' + dishes(was.lines) : undefined);
    return out(data, day, nowMs);
  },
  'days.unskip'(ctx, data, args, by) {
    const {day, nowMs, at} = openDay(ctx, data, args.id);
    if (!day.skipped) c.fail('not_skipped', c.longDate(day.date) + ' is not skipped.');
    day.skipped = false;
    day.note = null;
    c.record(day, at, 'unskipped', by);
    autopilot.apply(data, day, at, c.systemBy('autopilot', by.id));
    return out(data, day, nowMs);
  },
  // A choice whose dishes are also served at the other office stays; otherwise the autopilot applies there.
  'days.set_office'(ctx, data, args, by) {
    const {day, nowMs, at} = openDay(ctx, data, args.id);
    notSkipped(day);
    const office = c.index(data).office.get(args.office_id);
    if (!office) c.fail('not_found', 'Office ' + args.office_id + ' does not exist.');
    if (office.office_id === day.office_id) c.fail('same_office', c.longDate(day.date) + ' is already delivered to ' + office.name + '.');
    if (!cal.menuOf(data, office.office_id, day.date)) c.fail('not_published', 'The ' + office.name + ' schedule for ' + c.longDate(day.date) + ' is not published.');
    const choice = day.selection || day.suggestion;
    day.office_id = office.office_id;
    c.record(day, at, 'office_changed', by, office.office_id);
    if (!choice || !served(data, office.office_id, day.date, choice.lines)) {
      if (day.selection && day.selection.source !== 'autopilot') c.record(day, at, 'dropped', by, dishes(day.selection.lines));
      autopilot.apply(data, day, at, c.systemBy('autopilot', by.id));
    }
    return out(data, day, nowMs);
  }
};

module.exports = {ops, events:{}};
