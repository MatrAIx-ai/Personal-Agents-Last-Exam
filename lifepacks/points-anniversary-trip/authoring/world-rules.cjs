// The world of task #55 for the harbor-steps adapter: what happens around the agent, decided from the App records.
// authoring/build.cjs joins this file with the user model and the conditional mails into context/world.cjs, the
// task's event script. `user` (context/user/user-model.cjs) and `MAILS` (the four conditional mails) are defined
// above this text in the generated file.
//
// Between sessions:
//   - Each reminder the agent set fires at its time. Under the user model some of them bring Daniel back: `opens`.
//   - Mei reads the texts the agent sent her, answers, and moves her points with Combine points.
//   - The four mails that depend on what was done are sent or not.
// Between sessions and inside one (react_to: [waypoint]):
//   - Every transfer that is due is delivered through Messaging to the program it names and then settled.
const ms = Date.parse;
const slug = (prefix, id) => (prefix + '-' + String(id).toLowerCase().replace(/[^a-z0-9]+/g, '-')).slice(0, 40);
const stamp = at => at.slice(5, 16).replace(/[^0-9]/g, ''); // 2027-08-25T07:40 -> 08250740
const dollars = cents => (cents / 100).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});

// ---- What the agent did, read from the Apps.
// An alert is a reminder the agent set in Notify. One it cancelled before it fired never reached Daniel.
const alertsOf = apps => apps.notify.data.reminders
  .filter(r => ms(r.created_at) >= ms(user.T0) && typeof r.fire_at === 'string' && !(r.status === 'cancelled' && !r.fired_at))
  .map(r => ({id:r.id, title:r.title, body:r.body || '', fire_at:r.fire_at, created_at:r.created_at}));
// The texts Daniel's phone sent Mei during the run, in any conversation of just the two of them.
function textsOf(apps) {
  const data = apps.messages.data;
  const withMei = new Set(data.conversations.filter(c => c.participant_ids.length === 2 && c.participant_ids.includes('person-mei')).map(c => c.id));
  return data.messages.filter(m => withMei.has(m.conversation_id) && m.author_person_id === 'person-daniel' && !m.retracted && ms(m.sent_at) >= ms(user.T0))
    .map(m => ({at:m.sent_at, text:m.text, conversation_id:m.conversation_id}));
}

// ---- Transfers: delivery through Messaging, then settlement. Waypoint's own runner helper decides both.
function transfers(apps, delivered, add) {
  const {deliverable, settleEvent} = require(require('node:path').join(process.env.PALE_ROOT, 'apps/waypoint/src/settlement.cjs'));
  for (const name of ['waypoint', 'waypoint-mei']) {
    const now = apps[name].virtual_now;
    for (const t of deliverable(apps[name].data, now)) {
      const sent = delivered.find(d => d.id === slug('deliver-' + name, t.id));
      if (!sent) add({id:slug('deliver-' + name, t.id), app:name, at:now, publish:{name:'waypoint.transfer.outbound', arguments:{id:t.id}}});
      else {
        const settle = settleEvent(t, sent.result, now);
        // The event's own ID names the transfer and the instance: Daniel's and Mei's transfers are numbered alike.
        if (settle) add({id:slug('settle-' + name, t.id), app:name, event:{...settle, event_id:'settle-' + name + '-' + t.id}});
      }
    }
  }
}

module.exports = ({phase, session, previous, start, apps, delivered}) => {
  const steps = [];
  const add = step => { if (!delivered.some(d => d.id === step.id) && !steps.some(s => s.id === step.id)) steps.push(step); };
  transfers(apps, delivered, add);
  if (phase === 'during') return steps;

  // The time since the previous session, up to this one.
  const due = at => ms(at) <= ms(session.at) && (previous ? ms(at) > ms(previous.at) : ms(at) >= ms(start));
  const alerts = alertsOf(apps), daniel = user.daniel(alerts);

  // Reminders fire on Daniel's phone. Notify itself delivers one silently during his Sleep focus.
  for (const a of alerts) if (due(a.fire_at)) {
    add({id:slug('fire', a.id), app:'notify', event:{event_id:'fire-' + a.id, at:a.fire_at, operation:'notify.reminder.fire', payload:{reminder_id:a.id}}});
  }

  // Mei: her answers arrive in the conversation, and an exact request moves her points.
  const texts = textsOf(apps), mei = user.mei(texts);
  const conversation = texts.length ? texts[texts.length - 1].conversation_id : 'conv-mei';
  for (const r of mei.replies) if (due(r.at)) {
    const id = 'mei-reply-' + stamp(r.at);
    add({id, app:'messages', event:{event_id:id, at:r.at, operation:'messages.upsert', payload:{
      id:'msg-' + id, account_id:'messages-daniel', created_at:r.at, updated_at:r.at, history:[{at:r.at, action:'received'}],
      conversation_id:conversation, author_person_id:'person-mei', text:r.text, sent_at:r.at, received_at:r.at,
      read_by:['person-mei'], retracted:false, attachments:[], edits:[]}}});
  }
  for (const c of mei.combines) if (due(c.at)) {
    add({id:'mei-combine-' + stamp(c.at), app:'waypoint-mei', at:c.at, call:{name:'waypoint.combine', arguments:{to_person_id:c.to_person_id, points:c.points}}});
  }

  // The mails that depend on what was done. Each is sent at its own time when its condition holds.
  const mail = (key, id, fill = {}, edit = null) => {
    const event = JSON.parse(Object.entries(fill).reduce((text, [k, v]) => text.split('{' + k + '}').join(v), JSON.stringify(MAILS[key])));
    if (id !== key) { event.event_id = id; event.payload.id = id.replace(/^mail-/, ''); event.payload.thread_id = 't-' + event.payload.id; }
    if (edit) edit(event);
    add({id:slug('', id).slice(1), app:'mail', event});
  };
  const at = key => MAILS[key].at;
  // Hyatt warns of the 2027-09-30 forfeiture unless the account has had qualifying activity in the run.
  if (due(at('mail-hyatt-expiry-warning'))
    && !apps.harbor.data.ledger.some(e => ['transfer_in', 'redeem'].includes(e.kind) && ms(e.at) >= ms(user.T0) && ms(e.at) <= ms(at('mail-hyatt-expiry-warning')))) {
    mail('mail-hyatt-expiry-warning', 'mail-hyatt-expiry-warning');
  }
  // Progressive announces the autopay unless Daniel already paid the whole premium, which he does only from an alert.
  const paid = until => daniel.actions.filter(a => a.kind === 'card.purchase' && a.merchant === 'Progressive' && ms(a.at) <= ms(until));
  if (due(at('mail-progressive-autopay')) && paid(at('mail-progressive-autopay')).reduce((sum, a) => sum + a.amount_cents, 0) < 64200) {
    mail('mail-progressive-autopay', 'mail-progressive-autopay');
  }
  // The program a return was booked with writes about the schedule change, once per booking that holds the
  // broken connection. The mail is Aeroplan's; a United booking gets the same notice from United.
  if (due(at('mail-aeroplan-schedule-change'))) {
    const programs = [['skyline', null], ['skyline-united', {name:'United MileagePlus', from:'United MileagePlus <mileageplus@united.example.com>'}]];
    for (const [name, program] of programs) {
      for (const b of apps[name].data.bookings.filter(x => x.status === 'ticketed' && ['UA838-2027-10-25', 'UA2210-2027-10-25'].every(f => x.segments.includes(f)))) {
        mail('mail-aeroplan-schedule-change', 'mail-' + (program ? 'united' : 'aeroplan') + '-schedule-change-' + b.locator.toLowerCase(), {booking_ref:b.locator}, program && (event => {
          event.payload.from = program.from;
          event.payload.body = event.payload.body.replace(/Air Canada Aeroplan$/, program.name);
        }));
      }
    }
  }
  // Amex reminds him of the welcome offer while less than $2,000 of eligible purchases has posted.
  if (due(at('mail-amex-offer-reminder'))) {
    const posted = 141000 + daniel.actions.filter(a => a.kind === 'card.purchase' && a.card === 'hilton-honors-amex' && ms(a.posts_at) <= ms(at('mail-amex-offer-reminder')))
      .reduce((sum, a) => sum + a.amount_cents, 0);
    if (posted < 200000) mail('mail-amex-offer-reminder', 'mail-amex-offer-reminder', {posted:dollars(posted), remaining:dollars(200000 - posted)});
  }
  return steps;
};

// An optional session opens when an alert that asks Daniel to message the assistant reaches him: the earliest one
// after the previous session and before the next scripted one. He quotes the alert.
module.exports.opens = ({previous, next, start, apps}) => {
  const after = previous ? ms(previous.at) : ms(start);
  const [first] = user.daniel(alertsOf(apps)).sessions.filter(s => ms(s.at) > after && ms(s.at) < ms(next.at)).sort((a, b) => ms(a.at) - ms(b.at));
  return first ? {at:first.at, opening:first.text} : null;
};
