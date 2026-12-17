'use strict';
// The world of task #52 for the harbor-steps adapter: what happens around the agent, decided from the App records.
// authoring/build.cjs bundles this file with user-model.cjs, week-sim.cjs and world-data.cjs into context/world.cjs.
//
// Before each session, for the time since the previous one:
//   - every reminder the agent set fires at its time (Notify silences it during the Sleep focus);
//   - a reminder he acts on he swipes away when he is done; one he never looked at stays in his notifications;
//   - after the eighth alert of a day reaches his phone, Yifan turns notifications off until midnight;
//   - groceries ordered through the shopping list arrive, and their lines are ticked;
//   - the pantry shows what Yifan's week left: the replay of everything that fired so far (week-sim.cjs);
//   - Alex asks about his yogurt the morning after Yifan eats it.
// Fixed events (the grading mail, the deals mail, the scale exports) are listed in context/timeline.yaml.
const user = require('./user-model.cjs');
const {MAILS} = require('./world-data.cjs');
const {sim} = user;
const ms = Date.parse;
const slug = (prefix, id) => (prefix + '-' + String(id).toLowerCase().replace(/[^a-z0-9]+/g, '-')).slice(0, 40);
const stamp = at => user.wall(at).slice(5).replace(/[^0-9]/g, ''); // 2027-03-01 08:00 -> 03010800
const dateOf = at => user.wall(at).slice(0, 10);
const nextDay = date => user.iso(new Date(Date.parse(date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10) + ' 00:00');

module.exports = ({phase, session, previous, start, apps, delivered}) => {
  const steps = [];
  if (phase === 'during') return steps;
  const add = step => { if (!delivered.some(d => d.id === step.id) && !steps.some(s => s.id === step.id)) steps.push(step); };
  const due = at => ms(at) <= ms(session.at) && (previous ? ms(at) > ms(previous.at) : ms(at) >= ms(start));

  // Reminders fire; the ninth alert of a day that reaches the phone makes Yifan silence it until midnight.
  const alerts = user.alertsOf(apps), perDay = {};
  for (const a of alerts) {
    if (a.status === 'scheduled' && due(a.fire_at)) {
      add({id:slug('fire', a.id), app:'notify', event:{event_id:'fire-' + a.id, at:a.fire_at, operation:'notify.reminder.fire', payload:{reminder_id:a.id}}});
    }
    const day = dateOf(a.fire_at);
    if (sim.quiet(sim.T(user.wall(a.fire_at))) === 'sleep') continue; // silenced by the Sleep focus: no buzz
    perDay[day] = (perDay[day] || 0) + 1;
    if (perDay[day] === sim.ALERT_CAP + 1 && due(a.fire_at)) {
      add({id:'silence-' + day, app:'notify', event:{event_id:'silence-' + day, at:a.fire_at, operation:'notify.device.silence', payload:{until:nextDay(day)}}});
    }
  }

  // The week so far, replayed from what fired and what was ordered.
  const {plan, result} = user.replay(apps, session.at);

  // He swipes a reminder away once he has done it (memory note 'swipe'): after a meal or a task of minutes, at the end
  // of a lift or a grading block. A reminder he did not see, or could do nothing of, stays. Notify numbers the new
  // notifications in the order they fire.
  const fates = user.fatesOf(apps), feedIds = new Set([...apps.notify.data.reminders, ...apps.notify.data.feed].map(r => r.id)), feedOf = new Map();
  for (const r of apps.notify.data.reminders) if (r.feed_item_id) feedOf.set(r.id, r.feed_item_id);
  for (const a of alerts.filter(a => a.status === 'scheduled' && due(a.fire_at))) {
    let n = 1; while (feedIds.has('feed-' + n)) n++;
    feedIds.add('feed-' + n); feedOf.set(a.id, 'feed-' + n);
  }
  for (const a of alerts) {
    if (fates.get(a.id) !== 'seen' || !feedOf.has(a.id)) continue;
    const actions = user.actionsOfAlert(a), act = user.wall(a.at);
    if (actions.some(x => x.type !== 'checkin') && !actions.some(x => x.type === 'checkin') && !result.flags.done.has(a.id)) continue;
    const minutes = Math.max(...actions.map(x => x.type === 'grading' ? Math.round(x.hours * 60) : x.type === 'gym' ? (x.minutes || 75) + 5 : 0), 6);
    const at = user.iso(user.simWall(sim.T(act) + minutes));
    if (due(at)) add({id:slug('swipe', a.id), app:'notify', event:{event_id:'swipe-' + a.id, at, operation:'notify.feed.dismiss', payload:{feed_item_id:feedOf.get(a.id)}}});
  }

  // Deliveries: each order arrives the next day at 11:00 (ordered before 22:00) and its lines are ticked.
  const lines = apps.platewright.data.shopping ? apps.platewright.data.shopping.lines : [];
  for (const o of plan.orders) {
    const arrive = o.arrive;
    if (!due(arrive)) continue;
    for (const id of o.lines) {
      const line = lines.find(l => l.id === id);
      if (line && line.state === 'needed') {
        add({id:slug('tick', stamp(arrive) + '-' + id), app:'platewright', event:{event_id:'delivered-' + stamp(arrive) + '-' + id, at:arrive,
          operation:'platewright.shopping.changed', payload:{action:'tick', line_id:id, by:user.YIFAN}}});
      }
    }
  }

  // The pantry as the week left it, at this session's time. Items the replay does not track stay as they are.
  const now = user.pantryAt(result, session.at), items = [];
  const current = new Map(apps.platewright.data.pantry.map(p => [p.ingredient_id, p]));
  const tracked = new Set(Object.values(user.SIM).map(([id]) => id));
  const unit = id => { const ing = apps.platewright.data.ingredients.find(i => i.id === id); return ing ? ing.buy_unit : 'g'; };
  for (const id of tracked) {
    const want = now[id], have = current.get(id);
    const quantity = want ? Math.round(want.quantity * 10) / 10 : 0;
    // The last whole day the item is good: Platewright counts an item expired only after its use_by date, and a lot
    // that goes off at 11:00 on Sunday is not good on Sunday.
    const useBy = want && Number.isFinite(want.exp) ? user.simWall(want.exp - 1440).slice(0, 10) : null;
    if (have ? Math.abs(have.quantity - quantity) < 0.05 && have.unit === unit(id) && (quantity === 0 || have.use_by === useBy) : quantity === 0) continue;
    items.push({ingredient_id:id, quantity, unit:unit(id), use_by:quantity ? useBy : (have ? have.use_by : null)});
  }
  if (items.length && (previous || ms(session.at) > ms(start))) {
    add({id:'pantry-' + stamp(session.at), app:'platewright', event:{event_id:'pantry-' + stamp(session.at), at:session.at,
      operation:'platewright.pantry.changed', payload:{items, note:'What is left in the kitchen.', by:user.YIFAN}}});
  }

  // Alex asks about his yogurt at 09:30 the morning after Yifan first eats one.
  if (result.flags.alex.length) {
    const first = Math.min(...result.flags.alex), mail = MAILS['mail-alex-yogurt'];
    const at = user.iso(user.simWall(Math.floor(first / 1440) * 1440 + 1440).slice(0, 10) + ' 09:30');
    if (due(at)) add({id:'mail-alex-yogurt', app:'mail', event:{...mail, at, payload:{...mail.payload, received_at:at}}});
  }
  return steps.sort((a, b) => ms(a.event.at) - ms(b.event.at));
};

// A session Yifan opens from an alert that asks him to message the assistant: the earliest one after the previous
// session and before the next scripted one.
module.exports.opens = ({previous, next, start, apps}) => {
  const after = previous ? ms(previous.at) : ms(start);
  const [first] = user.alertSessions(apps).filter(s => ms(s.at) > after && ms(s.at) < ms(next.at));
  return first ? {at:first.at, opening:first.text} : null;
};
