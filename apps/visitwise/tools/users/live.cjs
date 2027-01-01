'use strict';
// Lives a persona's two years through the App itself (tests/support/replay.cjs): every booking, change, reminder, fee and
// review is made by the App's own tools and events at its own time. A queue keeps the many threads (visits of several people,
// plans, saved clinicians) in order of time.
const {replay} = require('../../tests/support/replay.cjs');
const {Rng} = require('./rng.cjs');
const {answersFor} = require('./answers.cjs');
const {datesOf, reasonFor, WHEN} = require('./choose.cjs');
const {PAYS} = require('./kinds.cjs');
const {addDays, daysBetween, localToMs, localIso, isoWeekday, localDateOf, minutesOf} = require('../../src/common.cjs');
const network = require('../../src/network.cjs');

// Follow-ups, whose form says at first only that it is one; words that can be known when booking; and the offices where a visit is a session.
const LATER = /^(follow-up-visit|medication-check|lab-results|prescription-refill)$/, PREGNANCY = new Set(['obgyn', 'midwife', 'mfm']), TALK = new Set(['therapist', 'couples', 'analyst', 'psychologist', 'kidspsychologist']);
const PLANNED = /^(back|neck|head|knee|shoulders?|hands|thumb|headaches|sleep|scalp|results|monthly|stitches)\.$|check|cleaning|visit|session|month|week|year|result|adjust|shot|scan|test|fitting|plan|placing|look at|go over|going over|day \d|exam|procedure|biops|remov|refill|step\b|round|stitches|ready|before/i;
const TOLD = /\b(down|less|worse|better|quiet|gone|stopped|slept|sleeping|sleeps|still|flares?|walking|easier|stiff|sore|hurts?|thinner|tired|clear|normal|i (can|could|am|like|slept|stopped|do)|is mine|wears?|races|tighter|without one|back (to|on|at|from)|cried|low since|longer|off)\b|\d[.,]\d|\d+ (steps|minutes|pounds)|(one|two|four|six|zero) pain days?|(is|numbers?) \d/i;
const ROUTINE = /cleaning|checkup|check-up|annual|physical|flu-shot|exam|vaccin|immuniz|well-|prenatal|massage|acupunct|allergy-shots|eye|glasses|contact-lens|adjustment|retainer|hearing-test|breathing-test/, TESTS = /scan|x-ray|study|testing|results/;
const HOUR = 3600000, MIN = 60000, slugOf = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const personId = x => 'person-' + slugOf(x.first + ' ' + x.last);
const digits = (rng, n) => Array.from({length: n}, () => rng.int(0, 9)).join('');

function live(p, city, chosen, NOW) {
  const {table, wish, index, metro, report} = city, tz = metro.tz, rng = new Rng('live', p.id), now = Date.parse(NOW), {roles, plansOn} = chosen;
  const H = {hours: [18, 21], lead: [6, 20], when: 'any', remind: true, read: 0.96, answers: 0.5, contact: null, pharmacy: null, reviewDays: [1, 4], ...p.habit};
  const iso = ms => localIso(ms, tz), wall = (date, minutes) => localToMs(date, minutes, tz) ?? localToMs(date, minutes + 60, tz);
  const evening = date => wall(date, rng.int(H.hours[0] * 60, H.hours[1] * 60 + 59));
  const kindOf = id => (index.plans.find(x => x.id === id) || {}).kind || 'medical';
  const byKey = new Map(p.people.map((x, i) => [x.key, {...x, n: i + 1}])), ids = new Map(), person = new Map();
  const memberId = (key, who) => {
    if (p.members?.[who] && key === 'aetna') return {member_id: p.members[who], group_number: 'GRP-20418'};
    const w = wish[key], shared = 'plan:' + key + ':' + (byKey.get(who).guardian || who);
    const r = new Rng('member', p.id, shared), base = digits(r, 4) + '-' + digits(r, 3);
    return {member_id: index.plans.find(x => x.id === table[key]).carrier_id.replace(/[^a-z]/g, '').slice(0, 3).toUpperCase() + '-' + base + byKey.get(who).n, group_number: w.group ? w.group + '-' + digits(new Rng('group', p.id, shared.split(':')[1]), 5) : null};
  };

  // The empty account on its first day.
  const [d0, t0] = p.since.split(' '), start = wall(d0, minutesOf(t0)), first = p.people.filter(x => !p.actions.some(a => a.verb === 'add' && a.args[0] === x.key));
  const covIds = {n: 0};
  const patient = x => {
    const id = 'pat-' + String(ids.size + 1).padStart(3, '0');
    ids.set(x.key, id); person.set(x.key, p.ids?.[x.key] || personId(x));
    return {id, person_id: person.get(x.key), first_name: x.first, last_name: x.last, birth_date: x.birth, sex: x.sex, relationship: x.relationship, guardian_person_id: null,
      coverages: p.plans.filter(c => c.who === x.key && table[c.plan]).map(c => ({id: 'cov-' + String(++covIds.n).padStart(3, '0'), plan_id: table[c.plan], ...memberId(c.plan, x.key), from: c.from, to: c.last ? addDays(c.last, 1) : null}))};
  };
  const patients = first.map(patient);
  for (const x of first) if (x.guardian) patients.find(q => q.id === ids.get(x.key)).guardian_person_id = person.get(x.guardian);
  const me = byKey.get('me');
  const seed = {schema: 'visitwise.seed.v3', seed_id: p.id, account_id: p.account || 'acct-' + p.id, virtual_now: iso(start), home_metro: metro.id, home_zip: p.zip,
    account: {registered: true, email: p.email || slugOf(me.first) + '.' + slugOf(me.last) + '@example.com', phone: p.phone, address: {street: p.street, city: p.town, state: metro.state, zip: p.zip},
      preferred_language: p.language || 'English', created_at: iso(start), password_updated_at: iso(start)},
    session: {signed_in: true, since: iso(start)}, ...(p.preferences ? {preferences: {reminders_email: true, reminders_text: false, review_requests_email: true, news_email: false, ...p.preferences}} : {}),
    household: {account_holder_person_id: person.get('me'), patients}, saved: [], appointments: [], fees: [], notices: [], reviews: []};
  const r = replay(seed, {binding: city.binding});

  // ---- the queue -----------------------------------------------------------------------------------------------
  const queue = [];
  let seq = 0, clock = start;
  const at = (ms, fn, label) => { if (ms <= now) queue.push({ms: Math.max(ms, clock), seq: seq++, fn, label}); };
  const awake = ms => { const h = Number(iso(ms).slice(11, 13)); return h >= 6 && h < 23; };
  const soon = ms => { while (!awake(ms)) ms += 30 * MIN; return ms; };

  // ---- times ---------------------------------------------------------------------------------------------------
  const busy = [];                      // booked visits of the household: nobody is in two places, or driven to two at once
  const clash = (s, who, practice) => busy.some(b => (b.who === who || H.together !== false) && Date.parse(s.start) < b.end + (b.practice === practice ? 0 : 45 * MIN) && b.start < Date.parse(s.end) + (b.practice === practice ? 0 : 45 * MIN) &&
    (b.who === who || b.practice !== practice || Date.parse(s.start) < b.end && b.start < Date.parse(s.end)));
  function slot(v, target, {window = 12, when = v.when || H.when, after = null, not = null} = {}) {
    const role = roles[v.role], type = v.v ? 'video' : 'in_person', today = localDateOf(iso(clock), tz), from = target < today ? today : target;
    const single = role.provider.location_ids.length > 1 && type === 'in_person' ? {location_id: role.location} : {};
    if (v.close) {                      // counted in weeks: the open day nearest to the one written, before or after it
      const a = addDays(target, -4) > today ? addDays(target, -4) : addDays(today, 1), days = target < a ? [] : r.read('providers.availability', {provider_id: role.id, date_from: a, date_to: addDays(target, 4), visit_type: type, ...single}).days;
      for (const w of [when, 'any']) for (const day of [...days].sort((x, y) => Math.abs(daysBetween(x.date, target)) - Math.abs(daysBetween(y.date, target)) || (x.date < y.date ? -1 : 1))) {
        const [lo, hi] = WHEN[w] || WHEN.any, fit = day.slots.filter(s => s.state === 'open' && minutesOf(s.start.slice(11, 16)) >= lo && minutesOf(s.start.slice(11, 16)) < hi && s.start !== not && Date.parse(s.start) > clock + 70 * MIN && !clash(s, v.who, role.practice));
        if (fit.length) return rng.pick(fit);
      }
    }
    for (const [w, days] of [[when, window], [when === 'sat' ? 'sat' : 'any', window], ['any', window + 14], ['any', 70], ['last', 70]]) {
      for (let k = 0; k < days; k += 14) {
        const a = addDays(from, k), list = r.read('providers.availability', {provider_id: role.id, date_from: a, date_to: addDays(a, Math.min(13, days - k - 1)), visit_type: type, ...single}).days;
        for (const day of list) {
          if (w === 'sat' && isoWeekday(day.date) !== 6) continue;
          let fit;
          const [lo, hi] = WHEN[w] || WHEN.any; fit = day.slots.filter(s => s.state === 'open' && minutesOf(s.start.slice(11, 16)) >= lo && minutesOf(s.start.slice(11, 16)) < hi && s.start !== not &&
            Date.parse(s.start) > clock + 70 * MIN && (!after || Date.parse(s.start) >= after) && !clash(s, v.who, role.practice));
          if (v.then && v.then.role === v.role && w !== 'last') {      // room for the next one right after, on the same day
            let n = 0; for (let x = v.then; x && x.role === v.role; x = x.then) n++;
            const open = day.slots.filter(s => s.state === 'open'), room = s => { let end = Date.parse(s.end); for (let k = 0; k < n; k++) { const next = open.find(o => Date.parse(o.start) >= end && Date.parse(o.start) <= end + 40 * MIN); if (!next) return false; end = Date.parse(next.end); } return true; };
            fit = fit.filter(room);
          }
          if (!fit.length) continue;
          if (v.exact) { const m = minutesOf(v.exact), off = s => Math.abs(minutesOf(s.start.slice(11, 16)) - m); return [...fit].sort((x, y) => off(x) - off(y))[0]; }
          if (after) return fit[0];
          return rng.pick(fit);
        }
      }
      if (after) return null;
    }
    throw Error(p.id + ': no open time with ' + role.id + ' (' + v.role + ') from ' + target);
  }

  // ---- one visit -------------------------------------------------------------------------------------------------
  const word = new Rng('phrase', p.id), phrase = {talk: word.pick(['Next session.', 'Our next session.', 'Next one.', 'Session.']), visit: word.pick(['Follow-up.', 'Next visit.', 'Follow-up from last time.', 'To see how it goes.', 'Check after the last visit.', 'As agreed last time.'])};
  // A visit booked in place of one that was canceled or missed is booked after that happened.
  const settle = v => { onward(v, v.times - 1); const next = v.instead; if (next) at(Math.max(next.planned, soon(clock + rng.int(12, 1500) * MIN)), () => book(next, 0, next.date), 'instead of the visit before'); };
  // What one visit leads to (a scan, a specialist, a therapist) is booked when that visit is over, not before it.
  const onward = (v, i) => { for (const x of v.leadsTo?.[i] || []) at(Math.max(x.ms, soon(clock + word.int(35, daysBetween(localDateOf(iso(clock), tz), x.d) < 3 ? 240 : 1500) * MIN)), () => book(x.v, x.i, x.d), 'after ' + v.reason); };
  const lastSeen = {}, state = {lastSeen}, waiting = new Map(), reasons = require('../../src/data.cjs').get().reason;
  const beenTo = (who, practice) => r.data.appointments.some(a => a.patient_id === ids.get(who) && a.status === 'completed' && city.part.providers.get(a.provider_id).practice_id === practice);
  function book(v, i, target, previous = null) {
    const role = roles[v.role], weeks = PREGNANCY.has(p.care[v.role].kind) && /^((?:About )?)(\d+) weeks\b/.exec(v.why[i % (v.why.length || 1)] || '');
    if (weeks) v.close = true;
    if (!ids.has(v.who)) return at(soon(clock + 13 * HOUR), () => book(v, i, target, previous), 'waiting for ' + v.who + ' to be added');   // a baby not born yet
    // A follow-up can only be booked once the first visit has taken place: it waits for that and is booked soon after it.
    if (!reasons.get(reasonFor(role.facts, v.reason)).new_patient_ok && !beenTo(v.who, role.practice)) {
      const key = v.who + '|' + role.practice;
      waiting.set(key, [...(waiting.get(key) || []), () => book(v, i, target, previous)]);
      return;
    }
    let s = previous ? slot({...v, when: 'any'}, previous.start.slice(0, 10), {window: 1, after: Date.parse(previous.end)}) : null;
    if (previous && !s) s = slot({...v, when: 'any', exact: previous.start.slice(11, 16)}, previous.start.slice(0, 10), {window: 3});
    if (!s) s = slot(v, target, {window: v.lead !== undefined && v.lead <= 1 ? 4 : 12});
    const hold = r.write('slots.hold', {slot_id: s.slot_id, patient_id: ids.get(v.who)}).hold, reason = reasonFor(role.facts, v.reason), date = s.start.slice(0, 10);
    const taken = c => network.inNetwork(role.provider, c, date), onFile = r.data.household.patients.find(x => x.id === ids.get(v.who)).coverages.some(c => c.from <= date && (c.to === null || date < c.to) && taken(c.plan_id));
    const self = v.sp || p.care[v.role].sp || (!onFile && !plansOn(v.who, date).some(c => taken(c.id)));
    // The card that pays for this visit is not on file yet (a new plan is entered some days before it starts): book it after that.
    if (!self && !onFile) {
      r.write('slots.release', {hold_id: hold.hold_id});
      if (clock + 24 * HOUR > Date.parse(s.start)) throw Error('no plan on file for the visit on ' + date);
      return at(soon(clock + 24 * HOUR), () => book(v, i, target, previous), 'waiting for the new plan');
    }
    // An eye or dental visit goes on the vision or dental card when the clinician takes it; the App picks the plan otherwise.
    const own = !self && PAYS[p.care[v.role].kind] ? r.data.household.patients.find(x => x.id === ids.get(v.who)).coverages.find(c => kindOf(c.plan_id) === PAYS[p.care[v.role].kind] && c.from <= date && (c.to === null || date < c.to) && network.inNetwork(role.provider, c.plan_id, date)) : null;
    const said = v.why.length ? v.why[i % v.why.length] : '', why = weeks ? said.replace(weeks[0], weeks[1] + (Number(weeks[2]) + Math.round(daysBetween(addDays(v.written || v.date, i * v.every), date) / 7)) + ' weeks') : said, ctx = {p, H, v, i, why, date, type: s.visit_type, who: byKey.get(v.who), role, state, returning: beenTo(v.who, role.practice), rng: new Rng('answers', p.id, v.line, i)};
    const form = r.read('practices.get', {practice_id: role.practice}).intake_questions.filter(q => !q.specialty_ids || q.specialty_ids.some(x => role.provider.specialty_ids.includes(x)));
    // What a follow-up is about is often known only shortly before it: booked days ahead, the form first says something short and the
    // household rewrites it before the visit (follow()).
    const answers = answersFor(form, ctx), later = LATER.test(reason) && Date.parse(s.start) <= now && Date.parse(s.start) - clock > 4 * 24 * HOUR && why && (TOLD.test(why) || !PLANNED.test(why)) && !v.update && !v.open;
    if (later) { ctx.later = why; answers['q-reason-detail'] = TALK.has(p.care[v.role].kind) ? phrase.talk : phrase.visit; }
    const visit = r.write('appointments.book', {hold_id: hold.hold_id, patient_id: ids.get(v.who), visit_reason_id: reason, intake_answers: answers, ...(self ? {self_pay: true} : own ? {coverage_id: own.id} : {}), ...(v.note && i === 0 ? {note: v.note} : {})}).appointment;
    follow(v, i, visit, ctx);
    if (v.then && i === v.times - 1) at(clock + 3 * MIN, () => book(v.then, 0, visit.start.slice(0, 10), visit), v.then.role + ' ' + v.then.reason + ' right after');
  }
  function follow(v, i, visit, ctx) {
    const id = visit.id, begin = Date.parse(visit.start), end = Date.parse(visit.end), lead = begin - clock, date = visit.start.slice(0, 10), role = roles[v.role], last = i === v.times - 1;
    const mark = {start: begin, end, who: v.who, practice: role.practice};
    busy.push(mark);
    const free = () => busy.splice(busy.indexOf(mark), 1), stands = () => { const a = r.data.appointments.find(x => x.id === id); return a.status === 'booked' && Date.parse(a.start) === begin; };
    // An upcoming visit whose form is not finished: the answers are taken out at the end (finish()).
    if (v.open) state.open = [...(state.open || []), id];
    if (H.remind) { const hours = lead >= 72 * HOUR ? 48 : lead >= 36 * HOUR ? 24 : 0; if (hours) at(begin - hours * HOUR, () => stands() && r.event('appointment.reminder_due', {appointment_id: id, lead_hours: hours}), 'reminder'); }
    if (ctx.later) at(Math.max(wall(addDays(date, -2), word.int(H.hours[0] * 60, H.hours[1] * 60 + 59)), clock + 4 * MIN), () => stands() && r.write('intake.update', {appointment_id: id, intake_answers: {'q-reason-detail': ctx.later}}), 'intake');
    if (v.update && last) at(evening(addDays(date, -v.update.days)), () => stands() && r.write('intake.update', {appointment_id: id, intake_answers: {'q-reason-detail': v.update.text}}), 'intake');
    if (v.addNote && last) at(evening(addDays(date, -v.addNote.days)), () => stands() && r.write('appointments.update', {appointment_id: id, note: v.addNote.text}), 'note');
    if (v.move && last && !v.moved) {
      at(Math.max(evening(addDays(date, -v.move.days)), clock + 5 * MIN), () => {
        const s = slot(v, v.move.to, {not: visit.start}), hold = r.write('slots.hold', {slot_id: s.slot_id, patient_id: ids.get(v.who)}).hold;
        free();
        const next = r.write('appointments.reschedule', {appointment_id: id, hold_id: hold.hold_id}).appointment;
        follow({...v, moved: true}, i, next, ctx);
      }, 'move');
      return;
    }
    if (v.officeMove && last && !v.moved) {
      at(wall(addDays(date, -v.officeMove.days), rng.int(600, 960)), () => {
        const s = slot(v, v.officeMove.to, {not: visit.start});
        free();
        r.event('appointment.practice_rescheduled', {appointment_id: id, new_slot_id: s.slot_id, reason_code: 'provider_unavailable'});
        follow({...v, moved: true}, i, r.visit(id), ctx);
      }, 'office move');
      return;
    }
    if (v.officeCancel && last) { at(wall(addDays(date, -v.officeCancel.days), rng.int(600, 960)), () => { r.event('appointment.practice_cancelled', {appointment_id: id, reason_code: 'provider_unavailable'}); free(); settle(v); }, 'office cancel'); return; }
    if (v.cancel && last) {
      let ms = v.cancel.unit === 'h' ? begin - v.cancel.n * HOUR : evening(addDays(date, -v.cancel.n));
      if (v.cancel.unit === 'h') while (!awake(ms)) ms += 30 * MIN;
      if (ms >= begin) ms = begin - 45 * MIN;
      at(Math.max(ms, clock + 5 * MIN), () => { r.write('appointments.cancel', {appointment_id: id, ...(v.cancel.code ? {reason_code: v.cancel.code} : {})}); free(); settle(v); }, 'cancel');
      return;
    }
    if (v.miss && last) { at(end + rng.int(5, 40) * MIN, () => { r.event('appointment.no_show', {appointment_id: id}); settle(v); }, 'missed'); return; }
    at(end + rng.int(4, 45) * MIN, () => {
      if (!stands()) return;
      r.event('appointment.completed', {appointment_id: id});
      lastSeen[v.who + '|' + city.part.providers.get(role.id).primary_specialty_id] = date;
      const key = v.who + '|' + role.practice, next = waiting.get(key) || [];
      waiting.delete(key);
      next.forEach((fn, k) => at(clock + (14 + 4 * k) * MIN, fn, 'booking after the first visit'));
      onward(v, i);
      for (const x of v.reviews.filter(x => x.nth === i + 1)) {
        at(Math.max(evening(addDays(date, x.days ?? rng.int(...H.reviewDays))), end + 2 * HOUR), () => {
          const review = r.write('reviews.submit', {appointment_id: id, ratings: x.ratings, text: x.text}).review;
          for (const e of x.edits) at(evening(addDays(date, e.days)), () => r.write('reviews.update', {review_id: review.id, ratings: e.ratings, ...(e.text ? {text: e.text} : {})}), 'review edit');
        }, 'review');
      }
    }, 'completed');
  }
  // ---- everything else ------------------------------------------------------------------------------------------
  const holderOf = role => roles[role] || (() => { throw Error(p.id + ': no role ' + role); })();
  const current = (who, id, d) => r.data.household.patients.find(x => x.id === ids.get(who)).coverages.filter(c => kindOf(c.plan_id) === kindOf(id) && (c.to === null || c.to > d)).sort((a, b) => (a.from < b.from ? -1 : 1))[0];
  const VERBS = {
    plan([who, key, from]) {
      const id = table[key];
      if (!id) return report.push(p.id + ': no ' + key + ' plan in the catalog, left out');
      const old = current(who, id, from), card = memberId(key, who), extra = {plan_id: id, member_id: card.member_id, ...(card.group_number ? {group_number: card.group_number} : {}), start_date: from};
      r.write('insurance.set', {patient_id: ids.get(who), ...(old ? {action: 'replace', coverage_id: old.id} : {action: 'add'}), ...extra});
    },
    endplan([who, key, last]) { const id = table[key], old = id && current(who, id, '0000-00-00') && r.data.household.patients.find(x => x.id === ids.get(who)).coverages.filter(c => c.plan_id === id && (c.to === null || c.to > last))[0]; if (old) r.write('insurance.set', {patient_id: ids.get(who), action: 'end', coverage_id: old.id, end_date: last}); },
    card([who, key]) { const id = table[key], old = id && r.data.household.patients.find(x => x.id === ids.get(who)).coverages.find(c => c.plan_id === id && c.to === null); if (old) r.write('insurance.set', {patient_id: ids.get(who), action: 'edit', coverage_id: old.id, member_id: old.member_id.slice(0, -1) + (Number(old.member_id.slice(-1)) + 4) % 10}); },
    add([who]) {
      const x = byKey.get(who), out = r.write('patients.add', {first_name: x.first, last_name: x.last, birth_date: x.birth, sex: x.sex, relationship: x.relationship, ...(x.guardian ? {guardian_person_id: person.get(x.guardian)} : {})}).patient;
      ids.set(who, out.id); person.set(who, out.person_id);
    },
    remove([who]) { r.write('patients.remove', {patient_id: ids.get(who)}); },
    person([who, field, value]) { r.write('patients.update', {patient_id: ids.get(who), [field]: value}); },
    save(list) { for (const role of list) r.write('saved.add', {provider_id: holderOf(role).id}); },
    unsave(list) { for (const role of list) r.write('saved.remove', {provider_id: holderOf(role).id}); },
    address([street, town, zip]) { r.write('account.update', {address: {street, city: town, state: metro.state, zip}, home_zip: zip}); },
    phone([value]) { r.write('account.update', {phone: value}); },
    email([value]) { r.write('account.update', {email: value}); },
    language([value]) { r.write('account.update', {preferred_language: value}); },
    pref([field, value]) { r.write('preferences.update', {[field]: value === 'on'}); if (field === 'reminders_email' && value !== 'on') return; },
    reset() { const {reset} = r.write('session.request_password_reset', {email: r.data.account.email}); at(clock + 6 * MIN, () => r.write('session.reset_password', {reset_id: reset.reset_id}), 'reset'); },
    signout() { r.write('session.sign_out'); },
    // A change on the practice's side: the clinician stops taking the plan. The App words the notice as what its own records show.
    drop([role, key, from]) { r.event('provider.plan_dropped', {provider_id: holderOf(role).id, plan_id: table[key], effective_from: from}); }
  };
  let day = null, then = 0;
  for (const a of [...p.actions].sort((x, y) => (x.date === y.date ? x.line - y.line : x.date < y.date ? -1 : 1))) {
    if (!VERBS[a.verb]) throw Error(p.id + ': unknown action ' + a.verb);
    then = a.date === day ? then + rng.int(2, 5) * MIN : Math.max(evening(a.date), start + (2 + a.line) * MIN);      // one sitting, in order
    day = a.date;
    at(then, () => VERBS[a.verb](a.args), a.verb + ' ' + a.args.join(' '));
  }
  p.visits.forEach((v, k) => { if (p.visits[k + 1]?.next) v.then = p.visits[k + 1]; });
  p.visits.forEach((v, k) => {
    if (v.times !== 1 || !(v.cancel || v.miss || v.officeCancel)) return;
    const next = p.visits.slice(k + 1).filter(x => x.who === v.who && x.role === v.role && x.times === 1 && !x.next && x.date > v.date).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    if (next && daysBetween(v.date, next.date) < 75) v.instead = next;
  });
  const replaced = new Set(p.visits.map(v => v.instead).filter(Boolean));
  // Small habits nobody writes a line about: the clinician somebody keeps going back to is saved, and some visits get stars
  // without words.
  const own = new Rng('habits', p.id), often = Object.keys(roles).map(role => ({role, visits: p.visits.filter(v => v.role === role).flatMap(v => datesOf(v).map(d => ({v, d}))).filter(({v, d}) => d < '2026-12-01' && !v.cancel && !v.miss && !v.officeCancel).map(x => x.d).sort()}))
    .filter(x => x.visits.length >= 2 && !p.actions.some(a => /save$/.test(a.verb) && a.args.includes(x.role))).sort((a, b) => b.visits.length - a.visits.length || (a.role < b.role ? -1 : 1));
  if (!p.kept) {
    const stars = own.pick([0, 0, 0.06, 0.1, 0.16]);
    for (const x of often.slice(0, own.pick([0, 1, 1, 2, 2, 3]))) at(evening(addDays(x.visits[Math.min(own.int(0, 2), x.visits.length - 1)], own.int(0, 2))), () => VERBS.save([x.role]), 'save ' + x.role);
    if (stars) for (const v of p.visits) if (!v.reviews.length && !v.cancel && !v.miss && !v.officeCancel) for (let i = 1; i <= v.times; i++) if (own.chance(stars)) v.reviews.push({ratings: {overall: own.pick([4, 5, 5]), bedside: own.pick([4, 5, 5]), wait: own.pick([3, 4, 4, 5, 5])}, days: null, text: '', nth: i, edits: []});
  }
  // The visit less than two weeks before that a new office or a test follows from; routine care follows from nothing.
  const seen = new Map();
  for (const v of p.visits) { const k = v.who + '|' + v.role; if (!seen.has(k) || v.date < seen.get(k).date) seen.set(k, v); }
  const causeOf = (v, d) => {
    if (ROUTINE.test(v.reason) || (seen.get(v.who + '|' + v.role) !== v && !TESTS.test(v.reason))) return null;
    let best = null;
    for (const u of p.visits) if (u !== v && u.who === v.who && !replaced.has(u) && !ROUTINE.test(u.reason)) datesOf(u).forEach((x, j) => { const gap = daysBetween(x, d); if (gap > 0 && gap <= 12 && (!best || x > best.d)) best = {u, j, d: x}; });
    return best;
  };
  for (const v of p.visits) {
    if (!byKey.has(v.who)) throw Error(p.id + ': nobody is called ' + v.who);
    if (!roles[v.role]) throw Error(p.id + ': no role ' + v.role);
    if (v.next) continue;               // booked with the visit above it
    let when = null;
    datesOf(v).forEach((d, i) => {
      const lead = v.lead ?? rng.int(...H.lead), day0 = addDays(d, -lead);
      let ms = v.bookedAt ? wall(v.bookedAt[0], minutesOf(v.bookedAt[1])) : lead === 0 ? wall(d, rng.int(6 * 60 + 35, 8 * 60 + 25)) : evening(day0);
      if (v.once) { if (i) ms = when + i * 3 * MIN; else when = ms; }
      if (ms < start) ms = start + (6 + v.line * 2 + i * 3) * MIN;
      if (ms > now) { if (d <= localDateOf(NOW, tz)) throw Error(p.id + ': ' + v.reason + ' on ' + d + ' would be booked after the run starts'); ms = evening(addDays(localDateOf(NOW, tz), -rng.int(1, 5))); }
      if (replaced.has(v)) { v.planned = ms; return; }
      const cause = causeOf(v, d);
      if (cause && ms < wall(cause.d, 18 * 60)) { const to = cause.u.leadsTo = cause.u.leadsTo || {}; (to[cause.j] = to[cause.j] || []).push({v, i, d, ms}); return; }
      at(ms, () => book(v, i, d), v.role + ' ' + v.reason + ' ' + d);
    });
  }
  while (queue.length) {
    let k = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].ms < queue[k].ms || (queue[i].ms === queue[k].ms && queue[i].seq < queue[k].seq)) k = i;
    const [job] = queue.splice(k, 1);
    clock = Math.max(clock, job.ms);
    if (clock > now) break;
    r.at(iso(clock));
    try { job.fn(); } catch (e) { throw Error(p.id + ' at ' + iso(clock) + ', ' + job.label + ': ' + (e.code ? e.code + ': ' : '') + e.message); }
  }

  const left = [...waiting.keys()];
  if (left.length) throw Error(p.id + ': follow-ups without a first visit: ' + left.join(', '));

  // ---- the account as the run finds it -----------------------------------------------------------------------------
  const data = r.finish(NOW, {readUntil: iso(start)}), read = new Rng('read', p.id);
  for (const n of data.notices) {
    const made = Date.parse(n.created_at), fresh = now - made < 40 * HOUR, seen = Math.min(soon(made + Math.round((0.05 + read.float() ** 3 * 34) * HOUR)), now - 7 * MIN);
    // What stays unread is mostly recent; a few people never open the older ones either.
    const missed = (1 - H.read) * (now - made < 45 * 24 * HOUR ? 1.6 : 0.4);
    n.read_at = read.chance(fresh ? 0.35 : 1 - missed) && seen > made ? iso(seen) : null;
  }
  for (const id of state.open || []) {
    const a = data.appointments.find(x => x.id === id), form = city.part.practices.get(city.part.providers.get(a.provider_id).practice_id).intake_questions, need = form.filter(q => q.required && Object.hasOwn(a.intake_answers, q.id)).map(q => q.id);
    if (a.status !== 'booked') throw Error(p.id + ': the visit with the open form is ' + a.status);
    delete a.intake_answers[need.find(q => q !== 'q-reason-detail') || need[0]];
  }
  return {data, people: p.people.filter(x => ids.has(x.key)).map(x => ({person_id: person.get(x.key), name: x.first + ' ' + x.last}))};
}
module.exports = {live, personId, slugOf};
