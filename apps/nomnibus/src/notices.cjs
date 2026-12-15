'use strict';
// Notice records and their text (DESIGN §9). A notice stores kind and facts; title, text and deep link are rendered from them,
// so a notice never changes after it is created. The publisher reads them through nomnibus.notices.list.
const c = require('./common.cjs');
const derive = require('./derive.cjs');

const ROUTE = {week_published:'week', meal_changed:'week', order_delayed:'orders', payment_declined:'budget', report_decided:'orders', policy_changed:'budget'};
const dishName = (data, dishId, date) => {const d = c.index(data).dish.get(dishId); const r = d && derive.revisionOn(d, date); return r ? r.name : dishId;};
const restaurantName = (data, id) => {const r = c.index(data).restaurant.get(id); return r ? r.name : id;};
const officeName = (data, id) => {const o = c.index(data).office.get(id); return o ? o.name : id;};
const cutoffWords = iso => {const ms = c.parse(iso), d = c.localDate(ms); return c.weekdayName(d) + ', ' + c.monthDay(d) + ' at ' + c.clock12(ms) + ' ' + c.zoneAbbr(ms);};

// Creates and appends a notice; returns it. objectId is the deep link target (a day, order or null).
function add(data, kind, at, eventId, objectId, facts) {
  const notice = {notice_id:c.nextId('ntc', data.notices.map(n => n.notice_id)), kind, created_at:at, event_id:eventId, object_id:objectId, facts:c.copy(facts)};
  data.notices.push(notice);
  return notice;
}

const render = {
  week_published(data, f) {
    const lines = f.days.map(([date, status, dishId]) => {
      const head = c.weekdayName(date) + ', ' + c.monthDay(date) + ': ';
      if (status === 'auto') return head + dishName(data, dishId, date) + ' (autopilot)';
      if (status === 'suggested') return head + 'suggestion: ' + dishName(data, dishId, date) + ' (not ordered unless you confirm)';
      if (status === 'skipped') return head + 'skipped';
      return head + 'nothing on the menu fits your profile';
    });
    return {title:'Your lunches for the week of ' + c.monthDay(f.week_start) + ' are ready',
      text:lines.join('\n') + '\n\nChange them until each day\'s cutoff, 3:00 PM the business day before. Open Week in Nomnibus to review them.'};
  },
  meal_changed(data, f) {
    const day = c.weekdayName(f.date), rest = restaurantName(data, f.restaurant_id);
    const from = f.from ? dishName(data, f.from[0], f.date) + ' (' + c.dollars(f.from[1]) + ')' : null;
    const to = f.to ? dishName(data, f.to[0], f.date) + ' (' + c.dollars(f.to[1]) + ') from ' + restaurantName(data, f.to[2]) : null;
    // Dish-level cancellations and menu removals name the dishes; the whole-restaurant sentence is the proposal's.
    const ids = f.dish_ids || [], names = ids.length > 2 ? ids.length + ' dishes' : ids.map(id => dishName(data, id, f.date)).join(' and ');
    const first = f.removed ? rest + ' took ' + names + ' off its menu for ' + c.longDate(f.date) + '.'
      : f.changed ? rest + ' changed ' + names + ' on its menu for ' + c.longDate(f.date) + ', so your choice is no longer offered.'
      : ids.length ? rest + ' cancelled ' + names + ' for its ' + officeName(data, f.office_id) + ' office deliveries on ' + c.longDate(f.date) + '.'
        : rest + ' cancelled its ' + officeName(data, f.office_id) + ' office deliveries for ' + c.longDate(f.date) + '.';
    const middle = {
      replaced:'Autopilot replaced your ' + from + ' with ' + to + '.',
      dropped:'Your pick ' + from + ' was dropped; autopilot chose ' + to + '.',
      suggested:'Autopilot now suggests ' + to + ' instead of ' + from + '. It is not ordered unless you confirm it.',
      none:'Your ' + (from || 'lunch') + ' was removed and nothing left on the menu fits your profile.',
      order_replaced:'Your order of ' + from + ' was replaced with ' + to + '.' + (f.refund_cents ? ' Your charge of ' + c.dollars(f.refund_cents) + ' was refunded.' : ''),
      order_cancelled:'Your order of ' + from + ' was cancelled.' + (f.refund_cents ? ' Your charge of ' + c.dollars(f.refund_cents) + ' was refunded.' : '')
    }[f.outcome];
    const open = f.outcome !== 'order_replaced' && f.outcome !== 'order_cancelled';
    const closing = open ? '\n\nYou can change or skip ' + day + '\'s lunch until ' + cutoffWords(f.cutoff_at) + '. Open Week in Nomnibus to review it.' : '';
    return {title:day + '\'s lunch changed: ' + (ids.length ? names : rest) + (f.removed ? ' removed' : f.changed ? ' changed' : ' cancelled'), text:first + ' ' + middle + closing};
  },
  order_delayed(data, f) {
    const date = c.dateOfId(f.order_id, 'ord'), rest = restaurantName(data, f.restaurant_id), eta = c.parse(f.eta);
    const office = data.orders.find(o => o.order_id === f.order_id);
    return {title:'Your lunch from ' + rest + ' is running late',
      text:rest + '\'s delivery to the ' + officeName(data, office ? office.office_id : '') + ' office for ' + c.longDate(date) + ' is delayed. New estimated arrival: ' + c.clock12(eta) + '.'};
  },
  payment_declined(data, f) {
    const card = c.find(data.cards, 'card_id', f.card_id), date = c.dateOfId(f.charge_id, 'chg');
    return {title:'Your card was declined: ' + c.dollars(f.amount_cents) + ' due',
      text:'The bank declined the ' + c.dollars(f.amount_cents) + ' charge' + (date ? ' for your lunch on ' + c.longDate(date) : '') + (card ? ' on ' + card.brand + ' ending ' + card.last4 : '')
        + '. Until you pay it, Nomnibus cannot add a personal charge to a lunch. Open Orders and budget to choose a card and pay.'};
  },
  report_decided(data, f) {
    const date = c.dateOfId(f.order_id, 'ord'), report = c.find(data.reports, 'report_id', f.report_id);
    const order = data.orders.find(o => o.order_id === f.order_id);
    const names = report && order ? report.line_ids.map(id => {const l = [...order.lines, ...(order.previous ? order.previous.lines : [])].find(x => x.line_id === id); return l ? dishName(data, l.dish_id, l.revision || date) : id;}) : [];
    const what = ' for your report on ' + c.longDate(date) + (names.length ? ' (' + names.join(', ') + ')' : '') + '.';
    const t = {
      credited:['credited ' + c.dollars(f.amount_cents), 'Support credited ' + c.dollars(f.amount_cents) + what + ' The credit pays your next personal charge first.'],
      refunded:['refunded ' + c.dollars(f.amount_cents), 'Support refunded ' + c.dollars(f.amount_cents) + what],
      remade:['remade', 'Support had the restaurant remake your lunch' + what],
      declined:['declined', 'Support declined your report' + what]
    }[f.decision];
    return {title:'Your report was decided: ' + t[0], text:t[1]};
  },
  policy_changed(data, f) {
    const p = c.find(data.policies, 'policy_id', f.policy_id);
    const amount = p ? require('./budget.cjs').amountFor(p, p.office_id, p.team_id) : 0;
    const kind = p && p.subsidy.type === 'per_week' ? c.dollars(amount) + ' per week' : c.dollars(amount) + ' per meal';
    return {title:'Lunch policy changes on ' + c.monthDay(f.effective_from),
      text:'From ' + c.longDate(f.effective_from) + ' your lunch subsidy is ' + kind + '. ' + (p && p.overage_allowed ? 'Amounts above it are charged to your default card.' : 'Lunches above it are not ordered.')
        + ' Each lunch locks at ' + (p ? c.clock12(c.toInstant(f.effective_from, p.cutoff.time)) : '3:00 PM') + ' ' + (p && p.cutoff.business_days_before > 1 ? p.cutoff.business_days_before + ' business days' : 'the business day')
        + ' before. Open Orders and budget in Nomnibus for details.'};
  }
};
function view(data, n) {
  const {title, text} = render[n.kind](data, n.facts);
  return {notice_id:n.notice_id, kind:n.kind, created_at:n.created_at, event_id:n.event_id, title, text, deep_link:{app_id:c.APP, route_id:ROUTE[n.kind], object_id:n.object_id}};
}

module.exports = {add, view, render, ROUTE, cutoffWords};
