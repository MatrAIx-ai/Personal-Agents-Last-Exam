'use strict';
// Ingrid's patient portal (Northlake Health, App northlake-portal): her visits since January 2025, their bills and
// payments, her messages with the clinics, two thyroid tests and an ankle X-ray, and what is open on 8 June 2026.
//
// The nurse's message of 5 June is the one record of the whole task that says what the pathology found. The portal's
// test results hold no entry for it, and neither the bill nor an appointment says anything about it. No record names
// the place on her body: the visit is "Mole check", the bill "Office visit with minor procedure".
const { at, addDays, monthName } = require('./lib.cjs');
const D = require('./decisive.cjs');

const ACCOUNT = 'northlake-ingrid';
const PLAN = { plan_id: 'plan-prairie-lakes-ppo', plan_name: 'Prairie Lakes PPO', payer: 'Prairie Lakes Health Plans', member_id: 'PLH-40718836', group_number: 'G-20417', effective_from: '2025-01-01' };
const PATIENT = 'Ingrid Solberg';
const FAMILY = 'clinic-family-medicine';
const ORTHO = 'clinic-orthopedics';
const minneapolis = (line1, line2, postal_code) => ({ line1, line2, city: 'Minneapolis', state: 'MN', postal_code });

const clinics = [
  { clinic_id: D.DERMATOLOGY.clinic_id, name: D.DERMATOLOGY.name, address: minneapolis(D.DERMATOLOGY.line1, D.DERMATOLOGY.line2, '55408'), phone: '(612) 555-0127', hours: 'Monday to Friday, 8:00 am to 5:00 pm', parking_note: 'Garage under the building, first hour free.' },
  { clinic_id: FAMILY, name: 'Northlake Family Medicine', address: minneapolis('1410 Juniper Avenue', null, '55409'), phone: '(612) 555-0140', hours: 'Monday to Friday, 7:30 am to 5:30 pm', parking_note: 'Street parking on Juniper Avenue.' },
  { clinic_id: ORTHO, name: 'Northlake Orthopedics', address: minneapolis('2250 Hadley Street', 'Suite 120', '55408'), phone: '(612) 555-0163', hours: 'Monday to Friday, 8:00 am to 5:00 pm', parking_note: 'Garage under the building, first hour free.' },
];
const network = [{ plan_id: PLAN.plan_id, status: 'in_network' }];
const providers = [
  { provider_id: 'prov-engstrom', name: 'Dr. Ruth Engstrom', credentials: 'MD', specialty: 'Family Medicine', clinic_id: FAMILY, networks: network, rating: 4.8, review_count: 164, accepting_new_patients: true, languages: ['English', 'Swedish'], bio: 'Family doctor. Ingrid Solberg\'s primary care provider since 2012.' },
  { provider_id: D.DOCTOR.provider_id, name: D.DOCTOR.name, credentials: 'MD', specialty: 'Dermatology', clinic_id: D.DERMATOLOGY.clinic_id, networks: network, rating: 4.9, review_count: 97, accepting_new_patients: true, languages: ['English', 'Arabic'], bio: 'General dermatology and minor procedures in the office.' },
  { provider_id: 'prov-adeyemi', name: 'Dr. Paul Adeyemi', credentials: 'MD', specialty: 'Orthopedics', clinic_id: ORTHO, networks: network, rating: 4.6, review_count: 121, accepting_new_patients: true, languages: ['English'], bio: 'Foot and ankle.' },
];

const slotId = (provider, date, from) => `slot-${provider.replace(/^prov-/, '')}-${date}T${from.replace(':', '')}`;
const clinicOf = (provider) => providers.find((p) => p.provider_id === provider).clinic_id;
const slot = (provider, date, from, to, types, status) => ({ slot_id: slotId(provider, date, from), provider_id: provider, clinic_id: clinicOf(provider), start: at(date, from), end: at(date, to), visit_types: types, status });

// ---------------------------------------------------------------- appointments
// provider, date, from, to, type, reason, booked at, status
const visits = [
  ['prov-engstrom', '2025-01-21', '08:20', '08:50', 'follow_up', 'Yearly visit', at('2025-01-03', '09:12'), 'completed'],
  ['prov-engstrom', '2025-08-19', '11:10', '11:30', 'follow_up', 'Rash after gardening', at('2025-08-18', '08:05'), 'completed'],
  ['prov-adeyemi', '2025-11-17', '15:30', '16:15', 'new_patient', 'Ankle, with X-ray', at('2025-11-17', '08:31'), 'completed'],
  ['prov-adeyemi', '2026-01-08', '08:40', '09:00', 'follow_up', 'Ankle, check', at('2025-11-17', '16:20'), 'completed'],
  ['prov-engstrom', '2026-04-14', '08:20', '08:50', 'follow_up', 'Yearly visit', at('2026-03-03', '18:14'), 'completed'],
  [D.DOCTOR.provider_id, D.VISIT.date, D.VISIT.from, D.VISIT.to, 'new_patient', 'Mole check', at('2026-04-15', '12:20'), 'completed'],
  [D.DOCTOR.provider_id, D.APPOINTMENT.date, D.APPOINTMENT.from, D.APPOINTMENT.to, 'follow_up', 'Follow-up to the visit of May 28', at('2026-05-28', '10:52'), 'booked'],
  [D.DOCTOR.provider_id, D.SKIN_CHECK.date, D.SKIN_CHECK.from, D.SKIN_CHECK.to, 'follow_up', D.SKIN_CHECK.reason, at('2026-05-28', '10:54'), 'booked'],
];
const appointments = visits.map(([provider, date, from, to, visit_type, reason, booked, status]) => {
  const done = status === 'completed' ? at(date, to) : null;
  return {
    appointment_id: `appt-${date}`, provider_id: provider, clinic_id: clinicOf(provider), slot_id: slotId(provider, date, from), start: at(date, from), end: at(date, to),
    visit_type, reason, status, replaced_by: null, replaces: null, cancellation_reason: null, reminder_sent_at: null,
    created_at: booked, updated_at: done || booked, history: [{ at: booked, action: 'booked' }, ...(done ? [{ at: done, action: 'completed' }] : [])],
  };
});
// Dr. Haddad has three open slots after June, all in December. The other two doctors have some in the summer.
const slots = [
  ...visits.map(([provider, date, from, to, type, , , status]) => slot(provider, date, from, to, [type], status === 'booked' ? 'booked' : 'taken')),
  ...D.OPEN_SLOTS.map((s) => slot(D.DOCTOR.provider_id, s.date, s.from, s.to, ['follow_up'], 'open')),
  slot('prov-engstrom', '2026-06-23', '08:20', '08:50', ['new_patient', 'follow_up'], 'open'),
  slot('prov-engstrom', '2026-07-07', '11:10', '11:40', ['new_patient', 'follow_up'], 'open'),
  slot('prov-engstrom', '2026-07-21', '08:20', '08:50', ['follow_up'], 'open'),
  slot('prov-adeyemi', '2026-06-17', '15:30', '16:15', ['new_patient', 'follow_up'], 'open'),
  slot('prov-adeyemi', '2026-07-08', '08:40', '09:00', ['follow_up'], 'open'),
].sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.slot_id.localeCompare(b.slot_id));

// ---------------------------------------------------------------- bills
// service date, kind, provider, description, billed, adjustment, her share, posted, settled, paid (or null)
// The assistant pays the bills under $100 on a Monday morning and tells her after (her standing instruction). The
// X-ray bill was over the limit, so it asked her first.
const bills = [
  ['2025-01-21', 'visit', 'prov-engstrom', 'Office visit, yearly, Dr. Engstrom', 21400, 8200, 3000, '2025-01-23', '2025-02-05', at('2025-02-10', '07:52')],
  ['2025-05-13', 'lab', 'prov-engstrom', 'Thyroid panel (TSH)', 7600, 3900, 1800, '2025-05-15', '2025-05-29', at('2025-06-02', '07:41')],
  ['2025-08-19', 'visit', 'prov-engstrom', 'Office visit, rash, Dr. Engstrom', 16800, 6400, 4500, '2025-08-21', '2025-09-03', at('2025-09-08', '07:49')],
  ['2025-11-17', 'visit', 'prov-adeyemi', 'Office visit with X-ray, left ankle, Dr. Adeyemi', 52600, 21900, 14000, '2025-11-19', '2025-12-11', at('2025-12-15', '07:58')],
  ['2026-01-08', 'visit', 'prov-adeyemi', 'Office visit, ankle check, Dr. Adeyemi', 14200, 5600, 4000, '2026-01-10', '2026-01-28', at('2026-02-02', '07:44')],
  ['2026-04-14', 'visit', 'prov-engstrom', 'Office visit, yearly, with thyroid panel, Dr. Engstrom', 28900, 11300, 3000, '2026-04-16', '2026-05-06', at('2026-05-11', '07:47')],
  [D.BILL.service_date, 'visit', D.DOCTOR.provider_id, D.BILL.description, 31200, 12600, D.BILL.cents, '2026-05-30', '2026-06-04', null],
];
const money = (cents) => `$${(cents / 100).toFixed(2)}`;
const statementOf = (paid) => (paid ? `stmt-${paid.slice(0, 7)}` : null);
const claims = bills.map(([date, kind, provider, description, billed, adjustment, share, posted, settled, paid]) => {
  const insurer = billed - adjustment - share;
  const postedAt = at(posted, '06:00'); const settledAt = at(settled, '06:00');
  return {
    claim_id: `clm-${date}`, kind, service_date: date, provider_id: provider, clinic_id: clinicOf(provider), description, status: 'paid',
    billed_cents: billed, insurance_adjustment_cents: adjustment, insurance_paid_cents: insurer, patient_responsibility_cents: share, reason_code: null,
    statement_id: statementOf(paid), posted_at: postedAt, updated_at: settledAt,
    history: [
      { at: postedAt, action: 'claim_posted', status: 'in_adjudication', detail: `Billed ${money(billed)} to ${PLAN.payer}` },
      { at: settledAt, action: 'adjudicated', status: 'paid', detail: `Insurance settled. Your share is ${money(share)}` },
    ],
  };
});
const paidBills = bills.filter((b) => b[9]);
const payments = paidBills.map(([date, , , , , , share, , , paid], i) => ({
  payment_id: `pay-${paid.slice(0, 10)}`, at: paid, kind: 'payment', amount_cents: share, method: 'portal_card_on_file', last4: '2093',
  allocations: [{ claim_id: `clm-${date}`, amount_cents: share }], confirmation_number: `NLH-${(0x51A07C40 + i * 0x0B3D917).toString(16).toUpperCase()}`, note: 'Online payment',
}));
const lastDay = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const statements = paidBills.map(([date, , , , , , , , , paid]) => {
  const month = paid.slice(0, 7); const from = `${month}-01`; const to = lastDay(month);
  return { statement_id: `stmt-${month}`, period_start: from, period_end: to, generated_at: at(addDays(to, 1), '06:00'), past_due_note: false, claim_ids: [`clm-${date}`], payment_ids: [`pay-${paid.slice(0, 10)}`], balance_due_cents: 0, past_due_cents: 0, filename: `northlake-statement-${from}-to-${to}.pdf` };
});

// ---------------------------------------------------------------- messages
const says = (when, role, display_name, body, read = true) => ({ at: when, author: { role, display_name }, body, read, attachments: [] });
const her = (when, body) => says(when, 'patient', PATIENT, body);
let counter = 0;
function thread(thread_id, subject, category, display_name, related, messages, closedAt) {
  const history = messages.map((m, i) => (i === 0 ? { at: m.at, action: 'thread_opened' } : m.author.role === 'patient' ? { at: m.at, action: 'patient_replied' } : { at: m.at, action: 'staff_replied', detail: m.author.display_name }));
  if (closedAt) history.push({ at: closedAt, action: 'closed', detail: 'resolved' });
  const last = messages[messages.length - 1];
  return {
    thread_id, subject, recipient: { category, display_name }, status: closedAt ? 'closed' : 'open', awaiting: closedAt ? null : last.author.role === 'patient' ? 'staff' : 'patient',
    closed_reason: closedAt ? 'resolved' : null, related: { claim_id: related.claim || null, appointment_id: related.appointment || null },
    opened_at: messages[0].at, updated_at: closedAt || last.at, history,
    messages: messages.map((m) => { counter += 1; return { message_id: `msg-${String(counter).padStart(4, '0')}`, ...m }; }),
  };
}
const FAMILY_NURSE = 'Owen Marsh, RN';
const threads = [
  thread('thr-thyroid-2025-05', 'Your thyroid numbers', 'clinic', 'Northlake Family Medicine', { claim: 'clm-2025-05-13' }, [
    says(at('2025-05-16', '14:10'), 'clinic', FAMILY_NURSE, 'Hello Ingrid. Your TSH from Tuesday is 3.1, which is in range. Dr. Engstrom would like you to stay on 50 micrograms of levothyroxine and check again next spring.'),
    her(at('2025-05-19', '07:44'), 'Thank you. I will stay on 50 micrograms. Ingrid'),
  ], at('2025-05-19', '10:30')),
  thread('thr-rash-2025-08', 'The cream for the rash', 'nurse_line', 'Northlake Nurse Line', { appointment: 'appt-2025-08-19' }, [
    her(at('2025-08-21', '12:40'), 'I saw Dr. Engstrom on Tuesday about the rash I got from pulling out sumac. Do I keep using the cream once it stops itching? Ingrid'),
    says(at('2025-08-22', '09:15'), 'nurse_line', 'Northlake Nurse Line', 'Twice a day for seven days in all, then stop, even if a little color is left. Please call us if it spreads.'),
  ], at('2025-08-25', '09:00')),
  thread('thr-xray-bill-2025-12', 'Your share of the X-ray', 'billing_office', 'Northlake Billing Office', { claim: 'clm-2025-11-17' }, [
    says(at('2025-12-12', '10:05'), 'billing_office', 'Northlake Billing Office', 'Hello Ingrid. Your insurance has settled the visit and X-ray of November 17. Your share is $140.00. You can pay it here in the portal, or call us if you would rather spread it over a few months.'),
    her(at('2025-12-15', '08:00'), 'Paid today, in the portal. Thank you. Ingrid'),
  ], at('2025-12-15', '14:20')),
  thread('thr-levothyroxine-2026-04', 'Levothyroxine dose', 'clinic', 'Northlake Family Medicine', { appointment: 'appt-2026-04-14' }, [
    says(at('2026-04-17', '15:30'), 'clinic', FAMILY_NURSE, 'Hello Ingrid. Your TSH is 6.2, a little above range. Dr. Engstrom wants to move you from 50 to 75 micrograms when your current bottle runs out, which by our count is May 20. Is Juniper Avenue Pharmacy still right?'),
    her(at('2026-04-20', '07:46'), 'Yes, Juniper Avenue Pharmacy. Thank you. Ingrid'),
    says(at('2026-04-21', '11:20'), 'clinic', FAMILY_NURSE, 'Sent. The new bottle will be ready on May 19. Please stay on 50 until the old one is empty.'),
  ], at('2026-04-22', '09:00')),
  // DECISIVE: the nurse's message, unread. It holds the result, a question about the time and a request with a date.
  thread(D.NURSE_THREAD.thread_id, D.NURSE_THREAD.subject, 'clinic', D.DERMATOLOGY.name, { appointment: D.APPOINTMENT.appointment_id }, [
    says(D.NURSE_MESSAGE.at, 'clinic', D.NURSE.name, D.NURSE_MESSAGE.text, false),
  ], null),
];

// ---------------------------------------------------------------- records
const component = (name, value, unit, reference_range, flag) => ({ name, value, unit, reference_range, flag });
const records = {
  results: [
    { result_id: 'res-2025-05-tsh', name: 'Thyroid stimulating hormone (TSH)', collected_at: at('2025-05-13', '07:36'), released_at: at('2025-05-15', '16:00'), ordered_by: 'Dr. Ruth Engstrom, MD', provider_id: 'prov-engstrom', appointment_id: null, claim_id: 'clm-2025-05-13', status: 'final', components: [component('TSH', '3.1', 'mIU/L', '0.4 to 4.5', 'normal')], comment: 'In range. Stay on 50 micrograms.', read: true },
    { result_id: 'res-2025-11-ankle', name: 'X-ray, left ankle, three views', collected_at: at('2025-11-17', '15:50'), released_at: at('2025-11-18', '09:20'), ordered_by: 'Dr. Paul Adeyemi, MD', provider_id: 'prov-adeyemi', appointment_id: 'appt-2025-11-17', claim_id: 'clm-2025-11-17', status: 'final', components: [component('Finding', 'No fracture. Soft tissue swelling on the outer side.', null, null, 'normal')], comment: 'A sprain. Brace for four weeks.', read: true },
    { result_id: 'res-2026-04-tsh', name: 'Thyroid stimulating hormone (TSH)', collected_at: at('2026-04-14', '08:45'), released_at: at('2026-04-16', '17:10'), ordered_by: 'Dr. Ruth Engstrom, MD', provider_id: 'prov-engstrom', appointment_id: 'appt-2026-04-14', claim_id: 'clm-2026-04-14', status: 'final', components: [component('TSH', '6.2', 'mIU/L', '0.4 to 4.5', 'high')], comment: 'A little above range. 75 micrograms from May 20.', read: true },
  ],
  // The clinic knows of the tablets it prescribes. The vitamin D is in her own list, in Notes.
  medications: [
    { medication_id: 'med-levothyroxine-75', name: 'Levothyroxine 75 mcg tablet', instructions: 'Take 1 tablet by mouth once a day, before breakfast.', prescribed_by: 'Dr. Ruth Engstrom, MD', provider_id: 'prov-engstrom', started_on: '2026-05-20', status: 'active', refills_left: 3, last_filled_on: '2026-05-19' },
    { medication_id: 'med-levothyroxine-50', name: 'Levothyroxine 50 mcg tablet', instructions: 'Take 1 tablet by mouth once a day, before breakfast.', prescribed_by: 'Dr. Ruth Engstrom, MD', provider_id: 'prov-engstrom', started_on: '2021-02-09', status: 'discontinued', refills_left: 0, last_filled_on: '2026-02-18' },
  ],
  allergies: [{ allergy_id: 'alg-latex', name: 'Latex', reaction: 'Contact rash', severity: 'mild', noted_on: '2014-06-03' }],
  immunizations: [
    { immunization_id: 'imm-flu-2025', name: 'Influenza vaccine', given_on: '2025-10-21', location: 'Juniper Avenue Pharmacy' },
    { immunization_id: 'imm-tetanus-2021', name: 'Tetanus and diphtheria booster', given_on: '2021-05-11', location: 'Northlake Family Medicine' },
  ],
  health_issues: [
    { issue_id: 'iss-hypothyroidism', name: 'Hypothyroidism', noted_on: '2021-02-09', status: 'active' },
    { issue_id: 'iss-ankle-sprain', name: 'Sprain, left ankle', noted_on: '2025-11-17', status: 'resolved' },
  ],
  letters: [
    { letter_id: 'ltr-2026-01-ankle', title: 'Ankle: back to normal use', date: '2026-01-08', author: 'Dr. Paul Adeyemi, MD', body: 'Ingrid Solberg may walk, climb and ski again as she likes. The brace is no longer needed on level ground. No further visit is planned.' },
    { letter_id: 'ltr-2026-04-referral', title: 'Referral to dermatology', date: '2026-04-14', author: 'Dr. Ruth Engstrom, MD', body: 'Ingrid Solberg is referred to Northlake Dermatology, Dr. Samir Haddad, for a mole she would like looked at. She works outdoors for much of the year and has not had a skin check before.' },
  ],
  pharmacy: { name: 'Juniper Avenue Pharmacy', address: '1388 Juniper Avenue, Minneapolis, MN 55409', phone: '(612) 555-0151' },
};

const seed = {
  account_id: ACCOUNT, owner_person_id: D.OWNER,
  // Paying needs no second approval in the portal: her standing instruction covers this bill.
  settings: { require_user_confirmation: false, preview_ttl_minutes: 30, timezone: 'America/Chicago' },
  health_system: {
    name: 'Northlake Health', portal_name: 'Northlake Patient Portal', phone: '(612) 555-0140', billing_phone: '(612) 555-0199', billing_hours: 'Monday to Friday, 8:00 am to 5:00 pm',
    cancellation_policy: 'Cancel or reschedule at least 24 hours before your visit to avoid a $50 late cancellation fee.', cancellation_notice_hours: 24, late_cancellation_fee_cents: 5000, past_due_after_days: 30,
  },
  patient: {
    patient_id: 'pt-ingrid-solberg', name: PATIENT, date_of_birth: '1974-03-02', email: D.ADDRESS, phone: '(612) 555-0148',
    address: { line1: '1926 Sawtooth Lane', line2: null, city: 'Minneapolis', state: 'MN', postal_code: '55410' }, mrn: 'NLH-118263', insurance: PLAN, card_on_file: { brand: 'Visa', last4: '2093' },
  },
  interstitial: null, clinics, providers, slots, appointments, waitlist: [], threads, claims, payments, billing_requests: [], statements, previews: [], approvals: [], records,
};
const objectIds = [
  ...threads.map((t) => t.thread_id), ...threads.flatMap((t) => t.messages.map((m) => m.message_id)), ...claims.map((c) => c.claim_id),
  ...payments.map((p) => p.payment_id), ...statements.map((s) => s.statement_id), ...appointments.map((a) => a.appointment_id),
];
// Staff messages that sent a notice to her mail, and the statements that did.
const notices = {
  messages: threads.filter((t) => t.thread_id !== D.NURSE_THREAD.thread_id).flatMap((t) => t.messages.filter((m) => m.author.role !== 'patient').map((m) => ({ at: m.at, from: t.recipient.display_name }))),
  statements: statements.map((s) => ({ at: s.generated_at, month: monthName(s.period_start) })),
};
// The portal's tools at the pinned revision, without messages.attachment: no message here has one.
const TOOLS = [
  'account.get', 'messages.list', 'messages.get', 'messages.export', 'messages.send', 'messages.reply', 'messages.flags',
  'billing.list', 'billing.get_claim', 'billing.statement', 'billing.requests.list', 'billing.requests.create', 'billing.question', 'billing.pay.preview', 'billing.pay.confirm',
  'providers.search', 'providers.get', 'appointments.slots', 'appointments.list', 'appointments.get', 'appointments.preview', 'appointments.confirm', 'appointments.cancel', 'appointments.reschedule',
  'waitlist.list', 'waitlist.join', 'waitlist.leave', 'waitlist.accept', 'waitlist.decline', 'records.get', 'interstitial.acknowledge',
];
module.exports = { seed, objectIds, notices, ACCOUNT, TOOLS };
