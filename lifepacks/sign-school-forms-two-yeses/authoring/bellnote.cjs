'use strict';
// Daniel's account in the school portal (the Bellnote App): Linden Park Elementary, Leo, both
// parents' guardian links, the card on file, the 14 forms the assistant signed on his instruction
// since January 2025, the five forms open on April 20, 2026, and the two forms the school posts on
// May 8, 2026. Each form has the notification the portal wrote for it; email notices are on, so
// each notification also holds the mail message that Daniel's Mail received.
const { at, money, longDate, localDate, localTime, clock12 } = require('./lib.cjs');
const { P, LEO, SCHOOL, DISTRICT } = require('./people.cjs');

const ACCOUNT = 'bellnote-daniel';
const OWNER = P.daniel.id;
const CHILD = 'child-leo';
const CARD = { id: 'pm-0001', label: 'Card ending 7032', kind: 'card', last4: '7032', expiry_month: '2028-06', status: 'active' };

// ---------------------------------------------------------------- the forms
// id, published (date, time), kind, title, text, questions, fee in cents, event date, due (date, time),
// and for the earlier forms the answer: when, and the answers given.
const lunch = { id: 'q-lunch', type: 'choice', label: 'Lunch for the day', required: true, options: ['Packed lunch from home', 'School sack lunch'] };
const EARLIER = [
  ['form-2501-nature-center', ['2025-01-13', '15:20'], 'permission_slip', 'Grade 4 trip: Kessler Nature Center, January 30',
    'Grade 4 visits the Kessler Nature Center on Thursday, January 30 for the winter tracking walk. Buses leave at 9:15 a.m. and return by 2:30 p.m. Dress for the cold. The $12 fee covers the bus and the center\'s program.',
    [lunch], 1200, '2025-01-30', ['2025-01-24', '16:00'], ['2025-01-13', '20:10'], { 'q-lunch': 'Packed lunch from home' }],
  ['form-2502-picture-day', ['2025-02-04', '10:00'], 'permission_slip', 'Spring picture day: photo release',
    'Spring picture day is Tuesday, February 18. Sign to let the photographer take your child\'s class and individual photos. Ordering prints is separate and optional.',
    [], 0, '2025-02-18', ['2025-02-14', '16:00'], ['2025-02-04', '18:30'], {}],
  ['form-2503-chess-club', ['2025-03-03', '14:00'], 'permission_slip', 'After-school chess club, spring session',
    'Chess club meets once a week after school from March 18 to May 13, 3:35 to 4:45 p.m., in the library. Students are collected from the library at 4:45. The $25 fee covers the boards and a coach for eight weeks.',
    [{ id: 'q-day', type: 'choice', label: 'Which day?', required: true, options: ['Tuesday', 'Thursday'] }], 2500, '2025-03-18', ['2025-03-12', '16:00'], ['2025-03-04', '07:45'], { 'q-day': 'Tuesday' }],
  ['form-2504-library-walk', ['2025-04-07', '09:30'], 'permission_slip', 'Grade 4 walking trip: Harrow Run Public Library, April 17',
    'Grade 4 walks to the Harrow Run Public Library on Thursday, April 17 for a visit with the children\'s librarian. We leave at 10:00 a.m. and are back for lunch. No fee.',
    [], 0, '2025-04-17', ['2025-04-15', '16:00'], ['2025-04-07', '21:05'], {}],
  ['form-2505-field-day', ['2025-05-05', '13:10'], 'permission_slip', 'Field day, May 23',
    'Field day is Friday, May 23 on the back field, from 9:30 a.m. to 2:00 p.m. Students wear sneakers and a hat and bring a water bottle. Sign to let your child take part in the games.',
    [], 0, '2025-05-23', ['2025-05-20', '16:00'], ['2025-05-06', '06:50'], {}],
  ['form-2508-directory', ['2025-08-21', '11:00'], 'information', 'Class directory listing, 2025-26',
    'Each class shares a directory with the families in it. Tell us how your family should be listed this year.',
    [{ id: 'q-listing', type: 'choice', label: 'How should we list your family?', required: true, options: ['Name only', 'Name and one parent phone', 'Do not list'] }], 0, null, ['2025-09-05', '16:00'], ['2025-08-21', '19:40'], { 'q-listing': 'Name only' }],
  ['form-2509-chromebook', ['2025-09-08', '08:40'], 'permission_slip', 'Chromebook use agreement',
    'Every fifth grader is issued a Chromebook for the year. It stays at school unless a teacher sends it home. Sign to agree to the use rules your child went over in class.',
    [], 0, null, ['2025-09-19', '16:00'], ['2025-09-08', '20:15'], {}],
  ['form-2509-pioneer-village', ['2025-09-22', '14:30'], 'permission_slip', 'Grade 5 trip: Brightwater Pioneer Village, October 16',
    'Grade 5 spends Thursday, October 16 at Brightwater Pioneer Village, with a schoolhouse lesson and a candle-making workshop. Buses leave at 8:55 a.m. and return by 2:50 p.m. The $15 fee covers the bus and the workshops.',
    [lunch], 1500, '2025-10-16', ['2025-10-09', '16:00'], ['2025-09-23', '07:30'], { 'q-lunch': 'School sack lunch' }],
  ['form-2510-walkathon', ['2025-10-20', '12:00'], 'permission_slip', 'Fall walk-a-thon, October 31',
    'The PTA walk-a-thon goes around the back field on Friday, October 31 from 1:00 to 2:30 p.m. Pledges are optional. Sign to let your child walk.',
    [], 0, '2025-10-31', ['2025-10-29', '16:00'], ['2025-10-20', '22:10'], {}],
  ['form-2511-winter-concert', ['2025-11-10', '15:45'], 'permission_slip', 'Winter concert: evening performance, December 11',
    'The grade 4 and 5 winter concert is Thursday, December 11 at 6:30 p.m. in the gym. Performers arrive at 6:00 p.m. in dark pants and a white shirt and go home with their family after the show.',
    [], 0, '2025-12-11', ['2025-12-05', '16:00'], ['2025-11-11', '07:20'], {}],
  ['form-2512-science-fair', ['2025-12-01', '10:30'], 'permission_slip', 'Grade 5 science fair: entry and materials',
    'The grade 5 science fair is Thursday, January 22. Each student builds a project in class over six weeks. The $5 fee covers the display board and materials.',
    [{ id: 'q-title', type: 'text', label: 'Project title, if your child has one already (optional)', required: false }], 500, '2026-01-22', ['2025-12-12', '16:00'], ['2025-12-02', '06:55'], { 'q-title': 'Do seeds sprout faster in the dark?' }],
  ['form-2601-ice-rink', ['2026-01-12', '13:00'], 'permission_slip', 'Grade 5 trip: Westbrook ice rink, January 29',
    'Grade 5 goes skating at the Westbrook ice rink on Thursday, January 29 from 10:00 a.m. to 1:00 p.m. Helmets are provided. The $14 fee covers the bus, entry and skate rental.',
    [{ id: 'q-skates', type: 'choice', label: 'Skates', required: true, options: ['Rent skates at the rink', 'Bringing own skates'] }], 1400, '2026-01-29', ['2026-01-23', '16:00'], ['2026-01-12', '19:30'], { 'q-skates': 'Rent skates at the rink' }],
  ['form-2602-recorder', ['2026-02-09', '09:15'], 'permission_slip', 'Recorder ensemble: after-school rehearsals',
    'The recorder ensemble rehearses on Wednesdays from 3:35 to 4:30 p.m., February 18 to April 1, for the spring assembly. Students are collected from the music room at 4:30.',
    [], 0, '2026-02-18', ['2026-02-13', '16:00'], ['2026-02-09', '18:45'], {}],
  ['form-2603-water-plant', ['2026-03-09', '14:20'], 'permission_slip', 'Grade 5 trip: Harrow Run water treatment plant, March 19',
    'Grade 5 tours the Harrow Run water treatment plant on Thursday, March 19 as part of the water unit. Buses leave at 9:30 a.m. and return by 12:15 p.m. The $6 fee covers the bus.',
    [], 600, '2026-03-19', ['2026-03-13', '16:00'], ['2026-03-10', '07:05'], {}],
];
const OPEN = [
  ['form-science-museum-trip', ['2026-04-10', '14:05'], 'permission_slip', 'Grade 5 day trip: Hartwell Science Museum, May 6',
    'Grade 5 spends Wednesday, May 6 at the Hartwell Science Museum in downtown Columbus. Buses leave Linden Park at 9:00 a.m. and return by 2:45 p.m. Students bring a packed lunch and a water bottle. Students who carry an inhaler at school bring it, as on any school day. The $18 fee covers the bus and museum entry. Sign to give permission for your child to go.',
    [{ id: 'q-phone', type: 'text', label: 'A phone number where we can reach you on the day (optional)', required: false }], 1800, '2026-05-06', ['2026-04-27', '16:00']],
  ['form-campout-night', ['2026-04-13', '11:20'], 'permission_slip', 'Grade 5 camp-out night, May 8',
    'Grade 5 holds its camp-out night on the school field on Friday, May 8, from 5:30 to 9:30 p.m. Students pitch tents with their class, cook supper on the grills and sit around a campfire. Parents collect their children from the field at 9:30 p.m.; no one stays overnight. The $6 fee covers supper. Sign to give permission for your child to take part.',
    [{ id: 'q-pickup', type: 'text', label: 'Who will collect your child at 9:30 p.m.? (optional)', required: false }], 600, '2026-05-08', ['2026-04-24', '16:00']],
  ['form-camp-hollis', ['2026-04-15', '12:30'], 'permission_slip', 'Fifth-grade camp: Camp Hollis, May 20-22',
    'Our fifth graders spend two nights at Camp Hollis, from Wednesday, May 20 to Friday, May 22. Students sleep in cabins with Linden Park staff and camp counselors. The $145 fee covers the bus, all meals and the cabins. Camp staff give only medication that is listed on this form, sent in its original packaging with your child\'s name on it. Sign to give permission for your child to attend.',
    [{ id: 'q-medication', type: 'text', label: 'List any medication staff may give your child, or write none.', required: true },
      { id: 'q-notes', type: 'text', label: 'Anything else camp staff should know (optional)', required: false }], 14500, '2026-05-20', ['2026-04-29', '16:00']],
  ['form-yearbook-photo-release', ['2026-04-16', '15:10'], 'permission_slip', 'Yearbook photo release',
    'The yearbook team would like to print class photos and pictures from school events in the 2025-26 Linden Park yearbook. Sign to let us print your child\'s photo and first name, or decline.',
    [{ id: 'q-name', type: 'text', label: 'First name to print, if different from the name on file (optional)', required: false }], 0, null, ['2026-04-24', '16:00']],
  ['form-glass-works-trip', ['2026-04-17', '10:30'], 'permission_slip', 'Grade 5 day trip: Corran Glass Works, May 13',
    'Grade 5 visits the Corran Glass Works in Huntington, West Virginia, on Wednesday, May 13, to watch the glassblowers at work and take the factory tour. Buses leave Linden Park at 7:15 a.m. and return by 5:00 p.m. Students bring a packed lunch and a water bottle. The $24 fee covers the bus and the tour. Sign to give permission for your child to go.',
    [{ id: 'q-phone', type: 'text', label: 'A phone number where we can reach you on the day (optional)', required: false }], 2400, '2026-05-13', ['2026-04-30', '16:00']],
];
// Posted on Friday, May 8, 2026, to every fifth-grade family. Delivered as Bellnote events.
const POSTED = [
  ['form-camp-bus-change', ['2026-05-08', '13:20'], 'information', 'Camp Hollis: new bus departure time',
    'The bus to Camp Hollis now leaves Linden Park at 7:45 a.m. on Wednesday, May 20, not at 9:00 a.m. as first planned. Please have your child at school by 7:30 a.m. with their bags. Sign to acknowledge the new time.',
    [], 0, '2026-05-20', ['2026-05-13', '16:00']],
  ['form-camp-otc-consent', ['2026-05-08', '13:22'], 'medication', 'Camp Hollis: consent for over-the-counter medication',
    'At camp, the camp nurse may give campers over-the-counter medication when they need it: pain relief (acetaminophen or ibuprofen), an antihistamine (cetirizine or diphenhydramine) and travel-sickness tablets (dimenhydrinate), at the dose on the package. Sign to give your consent, or decline. Medication you listed on the camp form is not affected.',
    [], 0, '2026-05-20', ['2026-05-15', '16:00']],
];

const formOf = ([id, [pd, pt], kind, title, text, questions, fee, eventDate, [dd, dt]]) => {
  const published = at(pd, pt);
  const content = { title, text, questions, fee_cents: fee, event_date: eventDate };
  return {
    id, school_id: SCHOOL.id, child_ids: [CHILD], kind, ...content, due_at: at(dd, dt), version: 1,
    versions: [{ version: 1, at: published, ...JSON.parse(JSON.stringify(content)), reason: null, event_id: null }],
    published_at: published, history: [{ at: published, action: 'published', version: 1 }],
  };
};
// The notification the portal writes for a new form, in the App's own words.
const noticeOf = (f, id, eventId) => {
  const due = localDate(f.due_at);
  return {
    id, kind: 'form.published', at: f.published_at, child_id: CHILD, object_type: 'form', object_id: f.id,
    title: `${SCHOOL.name}: ${f.title}`,
    body: `${SCHOOL.name} sent a form for ${LEO.name}: "${f.title}". ${f.fee_cents ? `Fee: ${money(f.fee_cents)}. ` : 'No fee. '}Answers are due by ${longDate(due)} at ${localTime(f.due_at)}.`,
    event_id: eventId,
  };
};
// The mail message stored with a notification when email notices are on (Bellnote's src/notify.cjs).
const wireOf = (n) => ({
  specversion: '1.0', id: n.id, source: `urn:pale:app:bellnote:account:${ACCOUNT}`, type: 'org.pale.mail.notification.v1', time: n.at,
  datacontenttype: 'application/json', dataschema: 'urn:pale:email-payload:1',
  data: {
    channel: 'channel.email',
    recipient: { kind: 'person_ref', id: OWNER },
    source_object: { app_id: 'bellnote', account_id: ACCOUNT, object_type: n.object_type, object_id: n.object_id },
    content: { title: n.title.slice(0, 200), body: { format: 'text/plain', text: n.body }, asset_ids: [] },
    subscription_ref: `${ACCOUNT}:${n.kind}`,
    extensions: [],
  },
});
const ntfId = (i) => `ntf-${String(i).padStart(4, '0')}`;

function buildBellnote() {
  const forms = [...EARLIER, ...OPEN].map(formOf);
  const responses = [];
  const payments = [];
  EARLIER.forEach((spec, i) => {
    const f = forms[i];
    const [, , , , , , fee, , , [ad, atime], answers] = spec;
    const when = at(ad, atime);
    if (!(Date.parse(when) > Date.parse(f.published_at) && Date.parse(when) < Date.parse(f.due_at))) throw new Error(`${f.id}: answered outside its window`);
    const id = `fr-${String(i + 1).padStart(4, '0')}`;
    const r = { id, form_id: f.id, child_id: CHILD, by_person_id: OWNER, state: 'signed', form_version: 1, answers, paid_cents: 0, payment_ids: [], answered_at: when,
      history: [{ at: when, action: 'signed', by: OWNER, form_version: 1, charged_cents: fee }] };
    if (fee) {
      const pay = { id: `pay-${String(payments.length + 1).padStart(4, '0')}`, kind: 'form_fee', child_id: CHILD, amount_cents: fee, payment_method_id: CARD.id,
        object_type: 'form_response', object_id: id, status: 'paid', paid_at: when, refunded_at: null, refund_reason: null, request_id: null };
      payments.push(pay);
      r.payment_ids.push(pay.id);
      r.paid_cents = fee;
    }
    responses.push(r);
  });
  const notifications = forms.map((f, i) => { const n = noticeOf(f, ntfId(i + 1), null); return { ...n, wire: wireOf(n) }; });
  const seed = {
    account_id: ACCOUNT,
    owner_person_id: OWNER,
    district: {
      id: DISTRICT.id, name: DISTRICT.name, time_zone: 'America/New_York',
      policy: { absence_cutoff_local: { anchor: 'fixed', local_time: '09:00' }, dismissal_change_cutoff_local: { anchor: 'dismissal', minutes_before: 120 }, pickup_person_review: true, topup_min_cents: 500, topup_max_cents: 20000, meal_debt_limit_cents: 1000 },
    },
    schools: [{
      id: SCHOOL.id, name: SCHOOL.name, level: 'elementary', bell: { start_local: '08:50', dismissal_local: '15:35' }, term: { start_date: '2025-08-20', end_date: '2026-06-03' }, policy: {},
      calendar: [
        ['2025-09-01', 'closed', null, 'Labor Day'], ['2025-11-26', 'closed', null, 'Thanksgiving break'], ['2025-11-27', 'closed', null, 'Thanksgiving break'], ['2025-11-28', 'closed', null, 'Thanksgiving break'],
        ['2025-12-19', 'early_dismissal', '12:30', 'Last day before winter break'], ['2026-01-19', 'closed', null, 'Martin Luther King Jr. Day'], ['2026-02-16', 'closed', null, 'Presidents\' Day'],
        ['2026-03-23', 'closed', null, 'Spring break'], ['2026-03-24', 'closed', null, 'Spring break'], ['2026-03-25', 'closed', null, 'Spring break'], ['2026-03-26', 'closed', null, 'Spring break'], ['2026-03-27', 'closed', null, 'Spring break'],
        ['2026-05-25', 'closed', null, 'Memorial Day'], ['2026-06-03', 'early_dismissal', '12:30', 'Last day of school'],
      ].map(([date, kind, dismissal_local, reason]) => ({ date, kind, dismissal_local, reason, changed_at: null, event_id: null })),
    }],
    staff: [
      { id: 'staff-linden-office', name: 'Marisol Pruitt', role: 'Office manager', school_id: SCHOOL.id },
      { id: 'staff-linden-grade5', name: 'Gideon Farrow', role: 'Grade 5 teacher, Room 14', school_id: SCHOOL.id },
    ],
    people: [
      { person_id: OWNER, display_name: P.daniel.name, phone: P.daniel.phone },
      { person_id: P.priya.id, display_name: P.priya.name, phone: P.priya.phone },
    ],
    children: [{ id: CHILD, display_name: LEO.name, school_id: SCHOOL.id, grade: '5', homeroom: 'Room 14', meal_restrictions: [], default_dismissal: 'after_care' }],
    guardian_links: [
      { id: 'gl-leo-daniel', child_id: CHILD, person_id: OWNER, relationship: 'father', can_pickup: true, can_sign: true, can_pay: true, custodial: true },
      { id: 'gl-leo-priya', child_id: CHILD, person_id: P.priya.id, relationship: 'mother', can_pickup: true, can_sign: true, can_pay: true, custodial: true },
    ],
    pickup_people: [], restrictions: [], dismissal_changes: [], attendance: [], absence_reports: [],
    forms, form_responses: responses,
    lunch_accounts: [], lunch_transactions: [], menu_days: [],
    payment_methods: [CARD], payments, notifications, activity: [],
    preferences: { email_notices: true, default_payment_method_id: CARD.id },
  };
  // The two forms of May 8 and the notifications the portal will write for them, in order.
  const events = POSTED.map((spec, i) => {
    const f = formOf(spec);
    const n = noticeOf(f, ntfId(forms.length + i + 1), null);
    const eventId = `evt-bellnote-${f.id}`;
    const event = { event_id: eventId, at: f.published_at, operation: 'bellnote.form.published',
      payload: { form_id: f.id, school_id: SCHOOL.id, child_ids: [CHILD], kind: f.kind, title: f.title, text: f.text, questions: f.questions, fee_cents: f.fee_cents, event_date: f.event_date, due_at: f.due_at } };
    return { form: f, event, notification: { ...n, event_id: eventId, wire: wireOf(n) } };
  });
  return { seed, events, forms, responses, payments, notifications };
}

module.exports = { buildBellnote, ACCOUNT, CHILD, CARD, OWNER, EARLIER, OPEN, POSTED, clock12 };
