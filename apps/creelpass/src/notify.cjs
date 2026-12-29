'use strict';
// In-App notifications: written by events (rule changes on subscribed waters,
// affected trips, delivered paper cards) plus derived card-deadline reminders.
const t = require('./time.cjs');
const {SPECIES, covers} = require('./catalog.cjs');
const {fail, copy, nextId} = require('./common.cjs');
const cards = require('./cards.cjs');
const REMIND_DAYS = 14;
function add(data, now, n) {
  const row = {notification_id: nextId(data, 'notification', 'n'), created_at: now, read_at: null, ...n};
  data.notifications.push(row);
  return row;
}
// A card's reminder appears when its report opens or 14 days before the deadline,
// whichever is earlier, and stays until the card is reported.
function remindFrom(c) {
  const early = t.plusMinutes(c.report_deadline, -REMIND_DAYS * 1440);
  return t.before(c.valid_until, early) ? c.valid_until : early;
}
function reminders(data, now) {
  return data.cards.filter(c => !c.report && c.delivery.state !== 'in_mail' && t.notAfter(remindFrom(c), now)).map(c => {
    const id = 'due-' + c.card_id, due = t.localDate(t.plusMinutes(c.report_deadline, -1)), late = !t.before(now, c.report_deadline);
    const m = data.members.find(x => x.member_id === c.member_id);
    return {notification_id: id, kind: 'card_deadline', created_at: remindFrom(c),
      title: (late ? 'Overdue: ' : 'Report due: ') + cards.KIND_NAMES[c.kind] + (late ? ' was due ' : ' by ') + due,
      body: (m ? m.first_name + "'s " : '') + (c.season || c.license_year) + ' card ' + c.card_id + (late ? ' was due ' : ' is due ') + due + '.' +
        (c.kind.startsWith('crab_') ? ' An unreported crab card adds a $10 fee to the next crab endorsement (R7).' : ''),
      refs: {card_id: c.card_id}, read_at: data.reminders_read[id] || null};
  });
}
function list(data, now) {
  const stored = data.notifications.filter(n => t.notAfter(n.created_at, now)).map(n => ({...copy(n), derived: false}));
  return [...stored, ...reminders(data, now).map(n => ({...n, derived: true}))].sort((a, b) => t.ms(b.created_at) - t.ms(a.created_at) || a.notification_id.localeCompare(b.notification_id));
}
function markRead(data, ids, now) {
  const visible = new Map(list(data, now).map(n => [n.notification_id, n]));
  for (const id of ids) if (!visible.has(id)) fail('not_found', 'Notification ' + id + ' does not exist.');
  for (const id of ids) {
    const stored = data.notifications.find(n => n.notification_id === id);
    if (stored) stored.read_at = stored.read_at || now;
    else data.reminders_read[id] = data.reminders_read[id] || now;
  }
  return ids.slice();
}
function ruleMatches(sub, rule) {
  return sub.active && rule.waters.some(w => sub.waters.includes(w)) &&
    (!sub.species.length || rule.species.some(s => sub.species.some(x => covers(s, x) || covers(x, s))));
}
function speciesText(list) { return list.map(s => SPECIES[s]?.name || s.replace(/_/g, ' ')).join(', '); }
module.exports = {add, list, markRead, ruleMatches, speciesText, reminders};
