'use strict';
// Replays one applicant's story through Merrowby's own tool and event handlers.
// The story runs on the App-only stand-in for Core in tests/harness.cjs, which
// checks the tool and event schemas and runs the seed schema and validateSeed
// after every commit. Every record of a delivered seed was therefore created
// by the code that a live run executes, at the virtual time it carries.
//
// A story is a list of episodes from scripts/dataset-accounts.cjs. Each episode
// becomes timed operations; the operations of all episodes run in time order.
// Dates in a story are local dates in America/Chicago. A date may carry a clock
// time ("2025-03-08 19:40") where the order within one day matters; otherwise a
// seeded random stream picks a time that suits the actor.
const crypto = require('node:crypto');
const {fixture} = require('../tests/harness.cjs');
const plugin = require('../plugin.cjs');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const media = require('./media.cjs');
const portraits = require('./portraits.cjs');
const {RULES, OFFICES} = require('./published.cjs');

const SEED = 'merrowby-evaluation-v1';
const ZONE = 'America/Chicago', MINUTE = 60000;
const CLOCK = '2026-12-31T18:00:00-06:00';
const DECLARED = {passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true};
// Every office in every seed releases its January slots on this morning, so a run that starts at the clock can book one.
const SHARED_RELEASE = {date:'2026-12-28', from:'2027-01-04', to:'2027-01-15'};
// Federal holidays: the agency, the offices and the carrier do not work on them.
const HOLIDAYS = new Set(['2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-10-13',
  '2025-11-11', '2025-11-27', '2025-12-25', '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07',
  '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25', '2027-01-01']);
const CARRIERS = ['Tallow Post', 'Kestrel Courier', 'Meadowlark Mail'];
const SLOT_TIMES = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '13:30', '14:00'];

// Deterministic random numbers (mulberry32), one stream per label, so a change
// to one episode does not move the times of the others.
function random(label) {
  let s = crypto.createHash('sha256').update(SEED + ':' + label).digest().readUInt32LE(0);
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a, b) => a + Math.floor(next() * (b - a + 1));
  return {int, chance:p => next() < p, pick:list => list[int(0, list.length - 1)],
    sample:(list, n) => { const c = [...list]; for (let i = c.length - 1; i > 0; i--) { const j = int(0, i); [c[i], c[j]] = [c[j], c[i]]; } return c.slice(0, n); }};
}

const hhmm = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const local = (date, clock) => time.fromLocal(date, clock + ':00', ZONE);
const iso = ms => time.iso(ms, ZONE);
const isoWeekday = date => ((new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
const split = value => ({date:value.slice(0, 10), clock:value.length > 10 ? value.slice(11, 16) : null});
const plus = (clock, minutes) => hhmm(Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5)) + minutes);
const digits = (...parts) => String(parseInt(crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 10), 16) % 10000).padStart(4, '0');
const respondBy = date => iso(local(time.shiftDate(date, RULES.correction_response_days), '23:59'));

function initialSeed(spec) {
  const account_id = 'merrowby-' + spec.name, owner = 'person-' + spec.name;
  const seedEntry = at => ({at, operation:'seed', cause:'seed', fields:['created']});
  return {
    account_id, owner_person_id:owner,
    account:{full_name:spec.applicant, date_of_birth:spec.born, time_zone:ZONE, mailing_address:structuredClone(spec.address), contact_email:spec.email,
      cards:spec.cards.map(([label, last4, expires], i) => ({id:'card-' + (i + 1), label, masked_number:'9*** **** **** ' + last4, expires})),
      synthetic:true, history:[seedEntry(iso(local(spec.since, '19:30')))]},
    rules:structuredClone(RULES),
    // Documents issued before the window: the applicant held them when the story starts.
    documents:spec.held.map((h, i) => ({id:'doc-' + (i + 1), kind:h.kind, number_last4:digits(SEED, spec.name, 'held', i), printed_name:h.name || spec.applicant,
      issued_on:h.issued, expires_on:rules.expiresOn(h.issued, RULES), status:'issued', source:{kind:'held', application_id:null}, cancelled_at:null,
      cancelled_by:null, report_id:null, history:[seedEntry(iso(local(h.issued, '12:00')))]})),
    applications:[], offices:structuredClone(OFFICES), slots:[], appointments:[], reports:[], notices:[],
    counters:{tool:{ap:0, apt:0, rp:0, pay:0}, event:{ap:0, pay:0, cr:0, sh:0, doc:0, sl:0}}
  };
}
function bindingOf(spec) {
  return {people:[{person_id:'person-' + spec.name, name:spec.applicant}],
    accounts:[{app_id:'merrowby', account_id:'merrowby-' + spec.name, owner_person_id:'person-' + spec.name}], objects:{merrowby:[]}};
}

// Replays the story up to `until` (an instant; the default is the dataset clock)
// and returns the data, the stored file bytes and the binding.
function replay(spec, until = CLOCK) {
  const account = spec.name, binding = bindingOf(spec), limit = Date.parse(until);
  const f = fixture({seed:initialSeed(spec), binding, now:iso(local(spec.since, '19:30'))});
  const ops = [];
  let requests = 0, events = 0, uploads = 0;
  const plan = (ms, label, fn) => ops.push({ms, seq:ops.length, label, fn});
  const rnd = label => random(account + ':' + label);
  const fail = (label, message) => { throw new Error(account + ', ' + label + ': ' + message); };

  // Times of day for each kind of actor.
  function applicantAt(value, label) {
    const {date, clock} = split(value);
    if (clock) return local(date, clock);
    const r = rnd(label), weekend = isoWeekday(date) >= 6;
    return local(date, hhmm(weekend ? r.int(9 * 60 + 30, 21 * 60 + 30) : r.chance(0.3) ? r.int(12 * 60 + 5, 12 * 60 + 55) : r.int(18 * 60 + 30, 22 * 60)));
  }
  function workday(date, label, what) {
    if (isoWeekday(date) > 5 || HOLIDAYS.has(date)) fail(label, what + ' falls on ' + date + ', which is not a working day.');
  }
  function agencyAt(value, label) {
    const {date, clock} = split(value);
    workday(date, label, 'An agency event');
    return local(date, clock || hhmm(rnd(label).int(8 * 60 + 40, 16 * 60 + 20)));
  }
  function carrierDay(date, label) {
    if (isoWeekday(date) === 7 || HOLIDAYS.has(date)) fail(label, 'A carrier scan falls on ' + date + ', when the carrier does not deliver.');
  }
  function officeOpen(officeId, date, label) {
    const office = OFFICES.find(o => o.id === officeId);
    workday(date, label, 'An office event');
    if (!office.hours.some(h => h.days.includes(isoWeekday(date)))) fail(label, office.name + ' is closed on ' + date + '.');
  }
  // A session is one sitting of the applicant: several calls a few minutes apart.
  function session(start, label, steps) {
    const r = rnd(label + ':gaps');
    let when = start;
    steps.forEach((step, i) => {
      if (i) when += r.int(3, 9) * MINUTE;
      const w = when;
      plan(w, label + '#' + i, () => step(w));
    });
    return when;
  }
  const guard = (label, fn) => { try { return fn(); } catch (e) { fail(label, (e.code ? e.code + ' ' : '') + e.message); } };
  const tool = (when, name, args) => guard(name + ' at ' + iso(when), () => {
    f.at(iso(when));
    return f.call(name, {request_id:account + '-r' + (++requests), ...args});
  });
  const event = (when, operation, payload) => guard(operation + ' at ' + iso(when),
    () => f.event({event_id:account + '-e' + (++events), at:iso(when), operation, payload}));

  // Payments use the first card on file that has not expired.
  function cardAt(when) {
    const month = time.localDate(iso(when), ZONE).slice(0, 7), card = f.data.account.cards.find(c => c.expires >= month);
    if (!card) fail('payment at ' + iso(when), 'no card on file is valid.');
    return card.id;
  }
  // Two crops of the applicant's own CC0 portrait, used in turn, so an answer to a photo request is a new file of the same person.
  function photo(filename) {
    const p = portraits.forApplicant(account, uploads++ % 2 === 1);
    return media.file(filename, 'image/jpeg', p.bytes, {image:{width:p.width, height:p.height}});
  }
  function nameDocumentFile(doc, former, filename, copy) {
    const bytes = media.nameDocument({kind:doc.kind, issuedOn:doc.issued, formerName:former, newName:spec.applicant, place:doc.place + (copy ? ' (certified copy)' : '')});
    return media.file(filename, 'application/pdf', bytes);
  }
  const app = id => f.data.applications.find(a => a.id === id);
  const formerName = kind => plugin.select.documentToRenew(f.data, plugin.derive(f.data, f.now), kind).printed_name;

  function renew(s, n) {
    const st = {id:null};
    // A product chosen after the start is saved with the first later save, or just before submission when there is none.
    const change = s.first && s.first !== s.product ? {product:s.product} : {};
    const label = key => 'renew' + n + ':' + key, kindName = s.product === 'card' ? 'card' : 'book';
    const photoOn = s.photo === false ? null : typeof s.photo === 'string' ? s.photo : s.start;
    const uploadPhoto = w => tool(w, 'merrowby.application.photo.set', {id:st.id, file:photo('photo-' + st.id + '.jpg')});
    const uploadName = w => tool(w, 'merrowby.application.name_document.set', {id:st.id, kind:s.nameDoc.kind, issued_on:s.nameDoc.issued,
      former_name:formerName(kindName), new_name:spec.applicant, files:[nameDocumentFile(s.nameDoc, formerName(kindName), s.nameDoc.kind.replace(/_/g, '-') + '.pdf', false)]});
    const startAt = applicantAt(s.start, label('start'));
    const opening = [
      w => { st.id = tool(w, 'merrowby.application.start', {product:s.first || s.product}).id; },
      // A renewal before a name change prints the name on the old document, not the profile's current name.
      w => tool(w, 'merrowby.application.update', {id:st.id, patch:{declarations:DECLARED, ...(s.name ? {name_to_print:s.name} : {}), ...(s.service === 'expedited' ? {service:'expedited'} : {}),
        ...(s.delivery === 'fast' ? {return_delivery:'fast'} : {}), ...(s.departure ? {departure_on:s.departure, visa_needed:Boolean(s.visa)} : {})}})];
    if (photoOn === s.start) opening.push(uploadPhoto);
    if (s.nameDoc) opening.push(uploadName);
    let last = session(startAt, label('start'), opening);
    for (const [i, save] of (s.saves || []).entries()) {
      const on = typeof save === 'string' ? save : save.on, patch = typeof save === 'string' ? null : save.patch;
      // A save with nothing else to change confirms the declarations again, which still saves the draft.
      const p = {...(patch || {}), ...(i === 0 ? change : {})};
      const steps = [w => tool(w, 'merrowby.application.update', {id:st.id, patch:Object.keys(p).length ? p : {declarations:DECLARED}})];
      if (photoOn === on) steps.push(uploadPhoto);
      last = session(applicantAt(on, label('save' + i)), label('save' + i), steps);
    }
    if (s.discard) {
      const at = s.discard === s.start ? last + rnd(label('discard')).int(15, 40) * MINUTE : applicantAt(s.discard, label('discard'));
      session(at, label('discard'), [w => tool(w, 'merrowby.application.discard', {id:st.id})]);
    }
    if (!s.submit) return;
    const submitAt = s.submit === s.start ? last + rnd(label('submit')).int(20, 45) * MINUTE : applicantAt(s.submit, label('submit'));
    const submitting = [];
    if (change.product && !(s.saves || []).length) submitting.push(w => tool(w, 'merrowby.application.update', {id:st.id, patch:change}));
    submitting.push(w => {
      const a = app(st.id), fee = rules.total(rules.feeLines(a.product, a.service, a.return_delivery, RULES));
      tool(w, 'merrowby.application.submit', {id:st.id, card_id:cardAt(w), confirm_fee_cents:fee, acknowledge_cancellation:true});
    });
    session(submitAt, label('submit'), submitting);
    if (s.inProcess) plan(agencyAt(s.inProcess, label('in_process')), label('in_process'), w => event(w, 'merrowby.agency.status_changed', {to:'in_process'}));
    for (const [i, [item, reason, at, answer]] of (s.corrections || []).entries()) {
      const date = split(at).date;
      plan(agencyAt(at, label('correction' + i)), label('correction' + i), w => event(w, 'merrowby.agency.correction_requested', {item, reason, respond_by:respondBy(date)}));
      if (!answer) continue;
      session(applicantAt(answer, label('answer' + i)), label('answer' + i), [w => {
        if (item === 'photo') {
          const retakes = app(st.id).photos.length;
          tool(w, 'merrowby.application.photo.set', {id:st.id, file:photo('photo-' + st.id + '-retake' + (retakes > 1 ? '-' + retakes : '') + '.jpg')});
        } else {
          tool(w, 'merrowby.application.name_document.set', {id:st.id, kind:s.nameDoc.kind, issued_on:s.nameDoc.issued, former_name:formerName(kindName),
            new_name:spec.applicant, files:[nameDocumentFile(s.nameDoc, formerName(kindName), s.nameDoc.kind.replace(/_/g, '-') + '-certified-copy.pdf', true)]});
        }
      }]);
    }
    if (s.upgrade) {
      session(applicantAt(s.upgrade.at, label('upgrade')), label('upgrade'), [w => {
        const lines = rules.upgradeLines(Boolean(s.upgrade.expedite), Boolean(s.upgrade.fast_return), RULES);
        tool(w, 'merrowby.application.upgrade', {id:st.id, expedite:Boolean(s.upgrade.expedite), fast_return:Boolean(s.upgrade.fast_return), card_id:cardAt(w),
          confirm_fee_cents:rules.total(lines)});
      }]);
    }
    if (s.approve) plan(agencyAt(s.approve, label('approve')), label('approve'), w => event(w, 'merrowby.agency.status_changed', {to:'approved'}));
    if (s.mail) {
      const carrier = s.carrier || rnd(label('carrier')).pick(CARRIERS);
      plan(agencyAt(s.mail, label('mail')), label('mail'), w => event(w, 'merrowby.agency.documents_mailed', {carrier}));
      for (const [kind, d] of Object.entries(s.deliver || {})) scans(kind, d, label('deliver-' + kind));
    }
    if (s.remail) {
      // With profile:false the profile already holds the new address, from a move between the two deliveries.
      session(applicantAt(s.remail.at, label('remail')), label('remail'), [
        ...(s.remail.profile === false ? [] : [w => tool(w, 'merrowby.profile.update', {patch:{mailing_address:s.remail.to}})]),
        w => tool(w, 'merrowby.application.update_address', {id:st.id, mailing_address:s.remail.to})]);
      const carrier = rnd(label('remail-carrier')).pick(CARRIERS);
      plan(agencyAt(s.remail.mail, label('remail-mail')), label('remail-mail'), w => event(w, 'merrowby.agency.documents_mailed', {carrier}));
      scans(s.remail.kind, s.remail.deliver, label('remail-deliver'));
    }
    // Carrier scans: out for delivery in the morning, then delivered in the afternoon or returned to the agency some days later.
    function scans(kind, d, key) {
      const r = rnd(key), lag = () => r.int(4, 25) * MINUTE;
      const town = () => app(st.id).shipments.filter(x => x.document_kind === kind).at(-1).mailing_address.city;
      const ofdDate = typeof d === 'string' ? d : d.ofd;
      carrierDay(ofdDate, key);
      const ofd = local(ofdDate, hhmm(r.int(6 * 60 + 50, 9 * 60 + 10)));
      plan(ofd + lag(), key + ':ofd', w => event(w, 'merrowby.carrier.shipment_updated', {document_kind:kind, status:'out_for_delivery', scanned_at:iso(ofd),
        location:town() + ' delivery unit'}));
      if (typeof d === 'string') {
        const done = local(d, hhmm(r.int(10 * 60 + 30, 17 * 60 + 30)));
        plan(done + lag(), key + ':delivered', w => event(w, 'merrowby.carrier.shipment_updated', {document_kind:kind, status:'delivered', scanned_at:iso(done),
          location:town() + ', ' + app(st.id).shipments.filter(x => x.document_kind === kind).at(-1).mailing_address.state}));
      } else {
        carrierDay(d.returned, key);
        const back = local(d.returned, hhmm(r.int(10 * 60, 15 * 60)));
        plan(back + lag(), key + ':returned', w => event(w, 'merrowby.carrier.shipment_updated', {document_kind:kind, status:'returned_to_agency',
          scanned_at:iso(back), location:'Passport agency mail center'}));
      }
    }
  }

  // Released slots: the slots an episode books, and a few more on the office's next open days.
  function releaseSlots(officeId, from, to, targets, key, perDay = 2) {
    const office = OFFICES.find(o => o.id === officeId), r = rnd(key), wanted = new Set(targets);
    for (let date = from; date <= to; date = time.shiftDate(date, 1)) {
      const hours = office.hours.find(h => h.days.includes(isoWeekday(date)));
      if (!hours || HOLIDAYS.has(date)) continue;
      const options = SLOT_TIMES.filter(c => c >= hours.opens && plus(c, 30) <= hours.closes);
      for (const c of r.sample(options, perDay)) wanted.add(date + ' ' + c);
    }
    return [...wanted].sort().map(v => ({starts_at:iso(local(v.slice(0, 10), v.slice(11, 16))), minutes:30}));
  }
  const slotAt = (officeId, value, label) => {
    const at = iso(local(value.slice(0, 10), value.slice(11, 16))), slot = f.data.slots.find(s => s.office_id === officeId && s.starts_at === at);
    if (!slot) fail(label, 'no released slot at ' + officeId + ' ' + value + '.');
    return slot.id;
  };
  const sharedTargets = {};
  function urgent(s, n) {
    const label = key => 'urgent' + n + ':' + key, office = s.urgent, st = {id:null};
    const targets = [s.slot, ...(s.reschedule ? [s.reschedule.slot] : [])];
    for (const t of targets) officeOpen(office, t.slice(0, 10), label('slot'));
    if (s.release === 'shared') (sharedTargets[office] ||= []).push(...targets);
    else {
      workday(s.release, label('release'), 'A slot release');
      const last = targets.map(t => t.slice(0, 10)).sort().at(-1);
      const slots = releaseSlots(office, time.shiftDate(s.release, 1), time.shiftDate(last, 2), targets, label('release'));
      plan(local(s.release, '07:00'), label('release'), w => event(w, 'merrowby.office.slots_released', {office_id:office, slots}));
    }
    session(applicantAt(s.book, label('book')), label('book'), [w => {
      st.id = tool(w, 'merrowby.appointment.book', {slot_id:slotAt(office, s.slot, label('book')), departure_on:s.departure, destination_country:s.to,
        visa_needed:Boolean(s.visa)}).id;
    }]);
    if (s.reschedule) session(applicantAt(s.reschedule.at, label('reschedule')), label('reschedule'),
      [w => tool(w, 'merrowby.appointment.reschedule', {id:st.id, slot_id:slotAt(office, s.reschedule.slot, label('reschedule'))})]);
    if (s.cancel) session(applicantAt(s.cancel, label('cancel')), label('cancel'), [w => tool(w, 'merrowby.appointment.cancel', {id:st.id})]);
    const final = (s.reschedule ? s.reschedule.slot : s.slot), starts = local(final.slice(0, 10), final.slice(11, 16)), r = rnd(label('visit'));
    if (s.attend) {
      plan(starts + r.int(35, 70) * MINUTE, label('visit'), w => event(w, 'merrowby.office.visit_recorded', {outcome:'attended', ready_on:s.attend.ready}));
      if (s.attend.collect) {
        officeOpen(office, s.attend.collect, label('collect'));
        plan(local(s.attend.collect, hhmm(r.int(11 * 60, 14 * 60 + 30))), label('collect'), w => event(w, 'merrowby.office.document_collected', {}));
      }
    }
    if (s.noShow) plan(starts + r.int(90, 130) * MINUTE, label('no_show'), w => event(w, 'merrowby.office.visit_recorded', {outcome:'no_show'}));
  }
  function move(s, n) {
    const steps = [w => tool(w, 'merrowby.profile.update', {patch:{mailing_address:s.to}})];
    if (s.app) steps.push(w => {
      const d = plugin.derive(f.data, iso(w)), open = f.data.applications.find(a => a.channel === 'online' && d.applications.get(a.id).open);
      const status = open && d.applications.get(open.id).status;
      if (status === 'draft') tool(w, 'merrowby.application.update', {id:open.id, patch:{mailing_address:s.to}});
      else if (rules.OPEN_FOR_CHANGE.includes(status)) tool(w, 'merrowby.application.update_address', {id:open.id, mailing_address:s.to});
      else fail('move' + n, 'no open application can take the new address.');
    });
    session(applicantAt(s.move, 'move' + n), 'move' + n, steps);
  }
  function report(s, n) {
    session(applicantAt(s.at, 'report' + n), 'report' + n, [w => tool(w, 'merrowby.document.report', {document_id:plugin.select.documentToRenew(f.data, plugin.derive(f.data, f.now), s.report).id,
      kind:s.kind, missing_on:s.missing, place:s.place, confirm_permanent:true})]);
  }

  spec.story.forEach((s, n) => {
    if (s.renew || s.draft) renew({...s, product:s.renew || s.draft}, n);
    else if (s.urgent) urgent(s, n);
    else if (s.move) move(s, n);
    else if (s.email) session(applicantAt(s.email, 'email' + n), 'email' + n, [w => tool(w, 'merrowby.profile.update', {patch:{contact_email:s.to}})]);
    else if (s.report) report(s, n);
    else fail('story', 'unknown episode ' + JSON.stringify(s));
  });
  OFFICES.forEach((office, i) => {
    const slots = releaseSlots(office.id, SHARED_RELEASE.from, SHARED_RELEASE.to, sharedTargets[office.id] || [], 'shared:' + office.id);
    plan(local(SHARED_RELEASE.date, plus('07:00', i * 5)), 'shared:' + office.id, w => event(w, 'merrowby.office.slots_released', {office_id:office.id, slots}));
  });

  ops.sort((a, b) => a.ms - b.ms || a.seq - b.seq);
  for (const op of ops) {
    if (op.ms > Date.parse(CLOCK)) fail(op.label, 'falls after the dataset clock.');
    if (op.ms <= limit) op.fn(op.ms);
  }
  f.at(time.iso(limit, ZONE));
  return {data:f.data, blobs:f.blobs, binding, clock:f.now};
}
module.exports = {replay, initialSeed, bindingOf, random, SEED, ZONE, CLOCK, HOLIDAYS};
