'use strict';
// Fixture engine shared by the patient profiles in scripts/profiles/. A profile supplies the patient, the plan, any
// extra providers and its story (appointments, claims, payments, statements, threads, routine history, waitlist,
// records); the engine supplies the health system, the clinics and providers, the slot calendars, the ledger helpers
// and the writers. Deterministic: same profile, same bytes. Run: node scripts/generate-fixture.cjs [profile ...]
const TZ = '-08:00';                      // Pacific standard time for the whole history (Nov 2026)
const PDT = '-07:00';
const daylight = day => (day >= '2025-03-09' && day < '2025-11-02') || (day >= '2026-03-08' && day < '2026-11-01');
const T = (day, hm, off) => day + 'T' + hm + ':00' + (off || (daylight(day) ? PDT : TZ));
const NOW = '2026-11-18T09:00:00-08:00';  // matches the shared registry clock
const hist = (entries) => entries.map(([at, action, detail]) => detail === undefined ? {at, action} : {at, action, detail});
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const nextMonth = day => {const [y, m] = day.split('-').map(Number); return (m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0'));};
const comp = (name, value, unit, reference_range, flag = 'normal') => ({name, value, unit, reference_range, flag});

function build(profile) {
  let state = profile.seed;
  const rand = () => {state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648;};
  const pick = list => list[Math.floor(rand() * list.length)];
  const ACCOUNT = profile.account_id, PERSON = profile.person_id, PLAN = profile.plan_id;
  const data = {
    account_id:ACCOUNT, owner_person_id:PERSON,
    settings:{require_user_confirmation:false, preview_ttl_minutes:30, timezone:'America/Los_Angeles'},
    health_system:{name:'Northlake Health', portal_name:'Northlake Patient Portal', phone:'(503) 555-0140', billing_phone:'(503) 555-0199', billing_hours:'Monday to Friday, 8:00 am to 5:00 pm Pacific',
      cancellation_policy:'Cancel or reschedule at least 24 hours before your visit to avoid a $50 late cancellation fee.', cancellation_notice_hours:24, late_cancellation_fee_cents:5000, past_due_after_days:30},
    patient:profile.patient,
    interstitial:null, clinics:[], providers:[], slots:[], appointments:[], waitlist:[], threads:[], claims:[], payments:[], billing_requests:[], statements:[], previews:[], approvals:[],
    records:{results:[], medications:[], allergies:[], immunizations:[], health_issues:[], letters:[], pharmacy:{name:'Northlake Pharmacy, Main Campus', address:'2200 Lakeshore Drive, Portland, OR 97210', phone:'(503) 555-0143'}}
  };

  // ---- clinics and providers (the health system is the same for every patient) ----
data.clinics.push(
  {clinic_id:'clinic-northlake-main', name:'Northlake Health Main Campus', address:{line1:'2200 Lakeshore Drive', line2:null, city:'Portland', state:'OR', postal_code:'97210'}, phone:'(503) 555-0140', hours:'Monday to Friday 7:30 am to 6:00 pm; Saturday 8:00 am to 1:00 pm', parking_note:'Garage B, validated at the front desk.'},
  {clinic_id:'clinic-eastbank', name:'Northlake Eastbank Clinic', address:{line1:'1601 SE Division Street', line2:null, city:'Portland', state:'OR', postal_code:'97202'}, phone:'(503) 555-0161', hours:'Monday to Friday 8:00 am to 5:00 pm', parking_note:'Street parking; MAX Green Line two blocks away.'},
  {clinic_id:'clinic-westhills', name:'Northlake West Hills Physical Therapy', address:{line1:'7705 SW Barnes Road', line2:'Suite 120', city:'Portland', state:'OR', postal_code:'97225'}, phone:'(503) 555-0188', hours:'Monday to Thursday 7:00 am to 7:00 pm; Friday 7:00 am to 4:00 pm', parking_note:'Free surface lot.'}
);
  const net = (status, other = 'in_network') => [{plan_id:'plan-cascade-ppo-silver', status}, {plan_id:'plan-evergreen-hmo', status:other}];
data.providers.push(
  {provider_id:'prov-okafor', name:'Dr. Adaeze Okafor', credentials:'MD', specialty:'Internal Medicine', clinic_id:'clinic-northlake-main', networks:net('in_network'), rating:4.8, review_count:212, accepting_new_patients:true, languages:['English', 'Igbo'], bio:'Primary care physician focused on preventive care and chronic condition management. Rosa\'s primary care provider since 2025.'},
  {provider_id:'prov-lindqvist', name:'Dr. Mats Lindqvist', credentials:'MD', specialty:'Internal Medicine', clinic_id:'clinic-eastbank', networks:net('in_network'), rating:4.5, review_count:88, accepting_new_patients:true, languages:['English', 'Swedish'], bio:'Internist with an interest in sports medicine and musculoskeletal pain.'},
  {provider_id:'prov-bhatt', name:'Priya Bhatt', credentials:'DPT', specialty:'Physical Therapy', clinic_id:'clinic-westhills', networks:net('in_network'), rating:4.9, review_count:143, accepting_new_patients:true, languages:['English', 'Gujarati', 'Hindi'], bio:'Orthopedic physical therapist. Treated Rosa\'s shoulder in the September and October visits.'},
  {provider_id:'prov-castellanos', name:'Dr. Luis Castellanos', credentials:'MD', specialty:'Dermatology', clinic_id:'clinic-northlake-main', networks:net('in_network', 'out_of_network'), rating:4.6, review_count:301, accepting_new_patients:true, languages:['English', 'Spanish'], bio:'Medical and surgical dermatology; same-week visits for new rashes and suspicious moles.'},
  {provider_id:'prov-haddad', name:'Dr. Nour Haddad', credentials:'MD', specialty:'Dermatology', clinic_id:'clinic-eastbank', networks:net('out_of_network', 'in_network'), rating:4.9, review_count:57, accepting_new_patients:true, languages:['English', 'Arabic', 'French'], bio:'Dermatologist with a focus on eczema and psoriasis. Not in the Cascade PPO network.'},
  {provider_id:'prov-whitfield', name:'Dr. Owen Whitfield', credentials:'DO', specialty:'Orthopedics', clinic_id:'clinic-westhills', networks:net('in_network'), rating:4.2, review_count:64, accepting_new_patients:false, languages:['English'], bio:'Non-operative orthopedics. Currently accepting referrals only.'},
  {provider_id:'prov-nakamura', name:'Dr. Keiko Nakamura', credentials:'MD', specialty:'Orthopedics', clinic_id:'clinic-northlake-main', networks:net('in_network'), rating:4.7, review_count:129, accepting_new_patients:true, languages:['English', 'Japanese'], bio:'Shoulder and knee specialist; works closely with the West Hills physical therapy team.'},
  {provider_id:'prov-reyes', name:'Camila Reyes', credentials:'PA-C', specialty:'Internal Medicine', clinic_id:'clinic-northlake-main', networks:net('in_network'), rating:null, review_count:0, accepting_new_patients:true, languages:['English', 'Spanish'], bio:'Physician assistant who joined the Main Campus primary care team in October 2026.'},
  {provider_id:'prov-singh', name:'Dr. Harpreet Singh', credentials:'MD', specialty:'Cardiology', clinic_id:'clinic-eastbank', networks:net('in_network'), rating:4.4, review_count:176, accepting_new_patients:true, languages:['English', 'Punjabi'], bio:'General cardiology and preventive heart care.'},
  {provider_id:'prov-mendes', name:'Tiago Mendes', credentials:'DPT', specialty:'Physical Therapy', clinic_id:'clinic-westhills', networks:net('in_network'), rating:4.3, review_count:39, accepting_new_patients:true, languages:['English', 'Portuguese'], bio:'Physical therapist; vestibular and balance rehabilitation.'}
);
  for (const p of (profile.extra_providers || [])) data.providers.push(p);

  // ---- slot calendars: from the clock through 2027-03-31, plus the historical slots the record references ----
  // The first four weeks are drawn from the fixture's main random stream exactly as before, so every slot a test or an
  // example names keeps its ID and status; the months after them come from a second stream. The booking window the tools
  // and pages use rolls with the clock (appointments.slots defaults to the 28 days after `from`, which defaults to now),
  // so a task that moves the clock forward always finds open times until the calendar's published end.
  const DAYS = 28, START = Date.parse('2026-11-19T00:00:00-08:00');
const schedules = {'prov-okafor':['09:00', '09:30', '10:30', '11:00', '14:00', '15:30'], 'prov-lindqvist':['08:30', '10:00', '13:30', '15:00'], 'prov-bhatt':['07:30', '08:30', '12:00', '16:00', '17:00'],
  'prov-castellanos':['08:00', '11:30', '14:30'], 'prov-haddad':['09:30', '13:00'], 'prov-whitfield':['10:00', '14:00'], 'prov-nakamura':['08:30', '10:30', '13:30', '15:30'], 'prov-reyes':['09:00', '11:00', '14:00', '16:00'], 'prov-singh':['08:00', '12:30', '15:00'], 'prov-mendes':['07:00', '12:30', '17:30']};
  Object.assign(schedules, profile.extra_schedules || {});
const slotId = (prov, start) => 'slot-' + prov.slice(5) + '-' + start.slice(0, 10) + 'T' + start.slice(11, 13) + start.slice(14, 16);
const CALENDAR_END = Date.parse('2027-04-01T00:00:00-07:00');  // first day not in the calendar
  let state2 = profile.seed2; const rand2 = () => {state2 = (state2 * 1103515245 + 12345) % 2147483648; return state2 / 2147483648;};
function daySlots(p, dayMs, r) {
  const dow = new Date(dayMs + 8 * 3600000).getUTCDay();
  if (dow === 0 || (dow === 6 && p.clinic_id !== 'clinic-northlake-main')) return;
  const day = new Date(dayMs + 8 * 3600000).toISOString().slice(0, 10);
  for (const hm of schedules[p.provider_id]) {
    if (r() < 0.45) continue;                       // the clinic is busy; roughly half the template times are open
    const start = T(day, hm, TZ), end = T(day, String(Number(hm.slice(0, 2)) + (hm.endsWith('30') ? 1 : 0)).padStart(2, '0') + ':' + (hm.endsWith('30') ? '00' : '30'), TZ);
    const types = p.specialty === 'Physical Therapy' ? ['follow_up'] : (r() < 0.5 ? ['new_patient', 'follow_up'] : ['follow_up']);
    if (!p.accepting_new_patients && types.includes('new_patient')) types.shift();
    data.slots.push({slot_id:slotId(p.provider_id, start), provider_id:p.provider_id, clinic_id:p.clinic_id, start, end, visit_types:types, status:r() < 0.3 ? 'taken' : 'open'});
  }
}
for (const p of data.providers) for (let d = 0; d < DAYS; d++) daySlots(p, START + d * 86400000, rand);
for (const p of data.providers) for (let t = START + DAYS * 86400000; t < CALENDAR_END; t += 86400000) daySlots(p, t, rand2);
// ---- the rest of the directory: providers drawn from open US government data (scripts/directory.json, written by
// scripts/build-directory.cjs). They join after the calendars above are drawn, and their own calendars come from a
// third stream, so every slot and record that existed before them keeps its ID, status and bytes. Each keeps two
// clinic days a week with two template times, which holds the seed well under the 2 MiB load limit.
  let state3 = 20261214; const rand3 = () => {state3 = (state3 * 1103515245 + 12345) % 2147483648; return state3 / 2147483648;};
for (const d of require('./directory.json').providers) {
  const {schedule_days, schedule_times, ...p} = d;
  if (data.providers.some(x => x.provider_id === p.provider_id)) throw new Error('Directory provider ID is taken: ' + p.provider_id);
  data.providers.push(p); schedules[p.provider_id] = schedule_times;
  for (let t = START; t < CALENDAR_END; t += 86400000) if (schedule_days.includes(new Date(t + 8 * 3600000).getUTCDay())) daySlots(p, t, rand3);
}
// Historical and booked slots referenced by appointments (added explicitly so every appointment matches a slot).
function slotFor(prov, start, end, status, types = ['follow_up']) {
  const p = data.providers.find(x => x.provider_id === prov);
  const s = {slot_id:slotId(prov, start), provider_id:prov, clinic_id:p.clinic_id, start, end, visit_types:types, status};
  const i = data.slots.findIndex(x => x.slot_id === s.slot_id);
  if (i >= 0) data.slots[i] = s; else data.slots.push(s);
  return s;
}
function appt(id, prov, start, end, visit_type, reason, status, extra, history) {
  slotFor(prov, start, end, status === 'booked' ? 'booked' : 'taken', visit_type === 'new_patient' ? ['new_patient', 'follow_up'] : ['follow_up']);
  const p = data.providers.find(x => x.provider_id === prov);
  data.appointments.push({appointment_id:id, provider_id:prov, clinic_id:p.clinic_id, slot_id:slotId(prov, start), start, end, visit_type, reason, status, replaced_by:null, replaces:null,
    cancellation_reason:null, reminder_sent_at:null, created_at:history[0][0], updated_at:history[history.length - 1][0], history:hist(history), ...extra});
}

  // ---- claims: billed = insurance adjustment + insurance paid + patient responsibility, to the cent ----
function claim(id, kind, service_date, prov, clinic, description, status, billed, adj, ins, resp, reason_code, statement_id, history) {
  if (status !== 'in_adjudication' && adj + ins + resp !== billed) throw new Error('Claim arithmetic does not sum: ' + id);
  data.claims.push({claim_id:id, kind, service_date, provider_id:prov, clinic_id:clinic, description, status, billed_cents:billed, insurance_adjustment_cents:adj, insurance_paid_cents:ins,
    patient_responsibility_cents:resp, reason_code, statement_id, posted_at:history[0][0], updated_at:history[history.length - 1][0], history:history.map(([at, action, st, detail]) => detail === undefined ? {at, action, status:st} : {at, action, status:st, detail})});
}
const posted = (at, billed) => [at, 'claim_posted', 'in_adjudication', 'Billed $' + (billed / 100).toFixed(2) + ' to ' + profile.patient.insurance.payer];

  // ---- statements ----
const stmt = (id, start, end, generated_at, past_due_note, claim_ids, payment_ids, balance_due_cents, past_due_cents) => data.statements.push({statement_id:id, period_start:start, period_end:end, generated_at, past_due_note, claim_ids, payment_ids, balance_due_cents, past_due_cents, filename:'northlake-statement-' + start + '-to-' + end + '.pdf'});

  // ---- threads ----
  let msgN = 1;
const msg = (at, role, name, body, read = true, attachments = []) => ({message_id:'msg-' + String(msgN++).padStart(4, '0'), at, author:{role, display_name:name}, body, read, attachments});
function thread(id, subject, category, display, status, awaiting, closed_reason, related, messages, history) {
  data.threads.push({thread_id:id, subject, recipient:{category, display_name:display}, status, awaiting, closed_reason, related, opened_at:messages[0].at, updated_at:history[history.length - 1][0], history:hist(history), messages});
}

  // ---- routine history (synthetic filler, fully paid): visits, labs, statements, payments, closed threads ----
  let seq = 0;
  function routine(ROUTINE) {
for (const r of ROUTINE) {
  seq++;
  const n = String(seq).padStart(2, "0"), startHm = r.hm, endHm = String(Number(r.hm.slice(0, 2)) + (r.hm.endsWith('30') ? 1 : 0)).padStart(2, '0') + ':' + (r.hm.endsWith('30') ? '00' : '30');
  const clinicId = r.prov ? data.providers.find(p => p.provider_id === r.prov).clinic_id : 'clinic-northlake-main';
  if (r.prov) appt('appt-h' + n, r.prov, T(r.day, startHm), T(r.day, endHm), r.visit, r.reason, 'completed', {}, [[T(addDays(r.day, -18), '10:00'), 'booked'], [T(r.day, endHm.slice(0, 2) + ':' + String(Number(endHm.slice(3)) + 5).padStart(2, '0')), 'completed', 'Visit completed']]);
  const ids = [], stmtId = 'stmt-' + nextMonth(r.day), resp = [];
  r.charges.forEach(([kind, desc, billed, adj, ins, pr], i) => {
    const id = 'clm-h' + n + String(i + 1);
    ids.push(id); if (pr > 0) resp.push([id, pr]);
    claim(id, kind, r.day, r.prov, clinicId, desc, 'paid', billed, adj, ins, pr, null, stmtId,
      [posted(T(addDays(r.day, 2), '06:00'), billed), [T(addDays(r.day, 21 + i), '06:00'), 'adjudicated', 'paid', pr === 0 ? 'Covered in full' : 'Insurer paid $' + (ins / 100).toFixed(2) + ', adjusted $' + (adj / 100).toFixed(2) + '; you owe $' + (pr / 100).toFixed(2)]]);
  });
  // The copay is paid online about four weeks after the visit, once the insurer has decided the claim, so the
  // statement that carries the charge also carries the payment and closes at a zero balance.
  const total = resp.reduce((s, [, v]) => s + v, 0), payDay = addDays(r.day, 27);
  if (total > 0) data.payments.push({payment_id:'pay-h' + n, at:T(payDay, '19:05'), kind:'payment', amount_cents:total, method:'portal_card_on_file', last4:profile.patient.card_on_file.last4, allocations:resp.map(([claim_id, amount_cents]) => ({claim_id, amount_cents})),
    confirmation_number:'NLH-A' + (seq * 7919).toString(16).toUpperCase().padStart(9, '0'), note:'Online payment, ' + nextMonth(r.day).slice(0, 4) + ' statement'});
  // One statement per month: a second visit in the same month joins the first visit's statement (Rosa has one visit a month).
  const existing = data.statements.find(x => x.statement_id === stmtId);
  if (existing) {existing.claim_ids.push(...ids); if (total > 0) existing.payment_ids.push('pay-h' + n);}
  else stmt(stmtId, nextMonth(r.day) + '-01', addDays(nextMonth(nextMonth(r.day)) + '-01', -1), T(nextMonth(nextMonth(r.day)) + '-01', '06:00'), false, ids, total > 0 ? ['pay-h' + n] : [], 0, 0);
  if (r.thread) {
    const base = addDays(r.day, -6), msgs = r.thread.lines.map(([role, name, body], i) => msg(T(addDays(base, i), i === 0 ? '08:10' : '14:20'), role, name, body));
    thread('thr-h' + n, r.thread.subject, r.thread.category, r.thread.display, 'closed', null, 'resolved', {claim_id:null, appointment_id:r.prov ? 'appt-h' + n : null}, msgs,
      [[msgs[0].at, 'thread_opened'], ...msgs.slice(1).map(m => [m.at, m.author.role === 'patient' ? 'patient_replied' : 'staff_replied', m.author.role === 'patient' ? undefined : m.author.display_name]), [T(addDays(r.day, 1), '09:00'), 'closed', 'resolved']]);
  }
}
  }

  profile.story({data, T, TZ, PDT, NOW, rand, pick, hist, addDays, nextMonth, comp, appt, slotFor, claim, posted, stmt, thread, msg, routine, PLAN});

  data.slots.sort((a, b) => a.start.localeCompare(b.start) || a.slot_id.localeCompare(b.slot_id));
  const model = require('../src/model.cjs');
  const binding = {people:[{person_id:PERSON, name:profile.patient.name}], accounts:[{app_id:'northlake-portal', account_id:ACCOUNT, owner_person_id:PERSON}], objects:{'northlake-portal':model.objects(data)}};
  const counts = {threads:data.threads.length, messages:data.threads.reduce((s, t) => s + t.messages.length, 0), claims:data.claims.length, payments:data.payments.length, appointments:data.appointments.length, slots:data.slots.length, providers:data.providers.length, records:model.records(data).length};
  return {data, binding, clock:{initial_time:NOW}, counts};
}
module.exports = {build, T, TZ, PDT, NOW, hist, addDays, nextMonth, comp};
