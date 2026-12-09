'use strict';
// Elena Varga, 41: a migraine patient with a quiet record until a bicycle fall on Saturday, September 12, 2026 broke
// her left wrist (a displaced distal radius fracture, the most common adult fracture). Urgent care, X-rays, a closed
// reduction and cast by orthopedics, weekly fracture checks, cast off at six weeks, hand therapy under way, and an
// out-of-network radiology read from the urgent care visit that is the open billing question at the clock. Cascade PPO
// Silver (primary care copay $30, specialist $50, urgent care $75, therapy $40, imaging 20% coinsurance). The care
// path follows the AAOS patient guidance for nonoperative distal radius fractures (X-rays weekly for three weeks and at
// six weeks, cast removal about six weeks, then therapy); amounts are typical allowed amounts. All synthetic.
const {T, TZ, hist, comp} = require('../fixture-lib.cjs');
const PLAN = 'plan-cascade-ppo-silver', PAYER = 'Cascade Health Plans';
const ELENA = ['patient', 'Elena Varga'];
const nets = (ppo, hmo) => [{plan_id:'plan-cascade-ppo-silver', status:ppo}, {plan_id:'plan-evergreen-hmo', status:hmo}];
module.exports = {
  name:'fracture', file:'fixtures/profiles/fracture.json', binding_file:'fixtures/profiles/fracture.binding.json', clock_file:'fixtures/profiles/fracture.clock.json',
  seed:20261120, seed2:20270403, account_id:'acct-elena', person_id:'person-elena', plan_id:PLAN,
  patient:{patient_id:'pt-elena', name:'Elena Varga', date_of_birth:'1985-02-27', email:'elena.varga@example.com', phone:'(503) 555-0129',
    address:{line1:'912 N Killingsworth Street', line2:null, city:'Portland', state:'OR', postal_code:'97217'}, mrn:'NLH-287430',
    insurance:{plan_id:PLAN, plan_name:'Cascade Health PPO Silver', payer:PAYER, member_id:'CHP-61209355', group_number:'G-33840', effective_from:'2025-01-01'},
    card_on_file:{brand:'Visa', last4:'9034'}},
  extra_providers:[
    {provider_id:'prov-ahmed', name:'Dr. Samir Ahmed', credentials:'MD', specialty:'Urgent Care', clinic_id:'clinic-northlake-main', networks:nets('in_network', 'in_network'), rating:4.3, review_count:258, accepting_new_patients:true, languages:['English', 'Arabic'], bio:'Urgent care physician at the Main Campus walk-in clinic, open seven days; splinting, stitches and X-rays on site.'}],
  extra_schedules:{'prov-ahmed':['08:30', '10:00', '11:30', '13:30', '15:00', '16:30']},
  story({data, appt, slotFor, claim, posted, stmt, thread, msg, routine}) {
    // ---- the quiet record before the fall: physicals, migraine follow-ups, a rash, a flu shot (each fully paid) ----
    const ROUTINE = [
      {day:'2025-02-11', hm:'09:00', prov:'prov-reyes', visit:'follow_up', reason:'Annual physical', charges:[['visit', 'Preventive visit, established patient', 24500, 9800, 14700, 0], ['lab', 'Comprehensive metabolic panel and lipid panel', 18600, 11160, 7440, 0]]},
      {day:'2025-04-22', hm:'11:00', prov:'prov-reyes', visit:'follow_up', reason:'Migraine follow-up; sumatriptan refill', charges:[['visit', 'Office visit, established patient, level 3', 19500, 7800, 8700, 3000]],
        thread:{category:'nurse_line', display:'Northlake Nurse Line', subject:'Migraines more often this spring', lines:[['patient', 'Elena Varga', 'I have had four migraines in three weeks, up from one or two a month. I am seeing Camila Reyes on April 22; is there anything I should track before then?'], ['nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Elena, keep a diary until the visit: the day, how long, what you took and what you ate or how you slept the day before. Bring it along; it makes the visit much more useful.']]}},
      {day:'2025-07-08', hm:'08:00', prov:'prov-castellanos', visit:'new_patient', reason:'Rash on both forearms', charges:[['visit', 'Dermatology consultation, new patient', 31000, 12400, 13600, 5000]]},
      {day:'2025-10-07', hm:'14:00', prov:null, visit:'follow_up', reason:'Influenza vaccine, nurse visit', charges:[['visit', 'Influenza vaccine and administration', 4500, 2000, 2500, 0]]},
      {day:'2026-02-10', hm:'09:00', prov:'prov-reyes', visit:'follow_up', reason:'Annual physical', charges:[['visit', 'Preventive visit, established patient', 24500, 9800, 14700, 0], ['lab', 'Comprehensive metabolic panel and lipid panel', 18600, 11160, 7440, 0]]},
      {day:'2026-05-12', hm:'11:00', prov:'prov-reyes', visit:'follow_up', reason:'Migraine follow-up', charges:[['visit', 'Office visit, established patient, level 3', 19500, 7800, 8700, 3000]],
        thread:{category:'nurse_line', display:'Northlake Nurse Line', subject:'How many sumatriptan a month is safe', lines:[['patient', 'Elena Varga', 'My migraine diary says I used sumatriptan nine days last month. Is that too many before my May 12 visit?'], ['nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Elena, nine days is at the top of what we like to see; more than ten a month can cause rebound headaches. Camila will go over a preventive option on the 12th. Keep the diary going.']]}}
    ];
    routine(ROUTINE);

    // ---- Saturday, September 12: the fall, urgent care, X-ray, splint, tetanus booster ----
    appt('appt-f001', 'prov-ahmed', T('2026-09-12', '11:30'), T('2026-09-12', '12:00'), 'follow_up', 'Left wrist injury after a bicycle fall', 'completed', {}, [[T('2026-09-12', '11:05'), 'booked', 'Walk-in'], [T('2026-09-12', '12:12'), 'completed', 'Visit completed']]);
    claim('clm-f001', 'visit', '2026-09-12', 'prov-ahmed', 'clinic-northlake-main', 'Urgent care visit, level 3, with splint application', 'paid', 32000, 12800, 11700, 7500, null, 'stmt-2026-09',
      [posted(T('2026-09-14', '06:00'), 32000), [T('2026-09-30', '06:00'), 'adjudicated', 'paid', 'Insurer paid $117.00, adjusted $128.00; you owe $75.00 (urgent care copay)']]);
    claim('clm-f002', 'lab', '2026-09-12', 'prov-ahmed', 'clinic-northlake-main', 'X-ray, left wrist, 3 views', 'paid', 14500, 5800, 6960, 1740, null, 'stmt-2026-09',
      [posted(T('2026-09-14', '06:00'), 14500), [T('2026-09-30', '06:00'), 'adjudicated', 'paid', 'Insurer paid $69.60, adjusted $58.00; you owe $17.40 (20% coinsurance)']]);
    claim('clm-f003', 'lab', '2026-09-12', null, 'clinic-northlake-main', 'Radiology interpretation, left wrist X-ray (Columbia Imaging Associates, out of network)', 'denied', 21000, 0, 0, 21000, 'out_of_network_provider', 'stmt-2026-09',
      [posted(T('2026-09-16', '06:00'), 21000), [T('2026-10-07', '06:00'), 'adjudicated', 'denied', 'Denied: out_of_network_provider (no agreement with Columbia Imaging Associates); the full charge was billed to you']]);
    claim('clm-f004', 'visit', '2026-09-12', 'prov-ahmed', 'clinic-northlake-main', 'Tdap vaccine and administration', 'paid', 8500, 3400, 5100, 0, null, 'stmt-2026-09',
      [posted(T('2026-09-14', '06:00'), 8500), [T('2026-09-30', '06:00'), 'adjudicated', 'paid', 'Preventive vaccine covered in full']]);

    // ---- Monday, September 14: orthopedics sets the bone and casts it; then weekly checks with X-rays ----
    appt('appt-f002', 'prov-nakamura', T('2026-09-14', '10:30'), T('2026-09-14', '11:00'), 'new_patient', 'Displaced left distal radius fracture, referred from urgent care', 'completed', {}, [[T('2026-09-12', '12:20'), 'booked', 'Booked by urgent care'], [T('2026-09-14', '11:25'), 'completed', 'Visit completed']]);
    claim('clm-f011', 'visit', '2026-09-14', 'prov-nakamura', 'clinic-northlake-main', 'Orthopedic consultation, new patient', 'paid', 28000, 11200, 11800, 5000, null, 'stmt-2026-09',
      [posted(T('2026-09-16', '06:00'), 28000), [T('2026-10-02', '06:00'), 'adjudicated', 'paid', 'Insurer paid $118.00, adjusted $112.00; you owe $50.00 (specialist copay)']]);
    claim('clm-f012', 'visit', '2026-09-14', 'prov-nakamura', 'clinic-northlake-main', 'Closed reduction of distal radius fracture, with manipulation', 'paid', 65000, 26000, 31200, 7800, null, 'stmt-2026-09',
      [posted(T('2026-09-16', '06:00'), 65000), [T('2026-10-02', '06:00'), 'adjudicated', 'paid', 'Insurer paid $312.00, adjusted $260.00; you owe $78.00 (20% coinsurance)']]);
    claim('clm-f013', 'visit', '2026-09-14', 'prov-nakamura', 'clinic-northlake-main', 'Cast application, short arm, and supplies', 'paid', 12000, 4800, 7200, 0, null, 'stmt-2026-09',
      [posted(T('2026-09-16', '06:00'), 12000), [T('2026-10-02', '06:00'), 'adjudicated', 'paid', 'Included with the reduction; no patient share']]);
    const check = (id, day, label, visitId, xrayId, stmtId, xrayHistory) => {
      appt(id, 'prov-nakamura', T(day, '08:30'), T(day, '09:00'), 'follow_up', 'Fracture check, ' + label, 'completed', {}, [[T('2026-09-14', '11:20'), 'booked'], [T(day, '09:04'), 'completed', 'Visit completed']]);
      claim(visitId, 'visit', day, 'prov-nakamura', 'clinic-northlake-main', 'Office visit, established patient, level 3 (fracture care)', 'paid', 19500, 7800, 6700, 5000, null, stmtId,
        [posted(T(day, '06:00').replace(day, nextDay(day, 2)), 19500), [T(nextDay(day, 16), '06:00'), 'adjudicated', 'paid', 'Insurer paid $67.00, adjusted $78.00; you owe $50.00 (specialist copay)']]);
      if (xrayHistory) claim(xrayId, 'lab', day, 'prov-nakamura', 'clinic-northlake-main', 'X-ray, left wrist, 2 views', xrayHistory.status, 14000, ...xrayHistory.split, xrayHistory.reason, stmtId, xrayHistory.history);
      else claim(xrayId, 'lab', day, 'prov-nakamura', 'clinic-northlake-main', 'X-ray, left wrist, 2 views', 'paid', 14000, 5600, 6720, 1680, null, stmtId,
        [posted(T(nextDay(day, 2), '06:00'), 14000), [T(nextDay(day, 16), '06:00'), 'adjudicated', 'paid', 'Insurer paid $67.20, adjusted $56.00; you owe $16.80 (20% coinsurance)']]);
    };
    const nextDay = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
    check('appt-f003', '2026-09-21', '1 week', 'clm-f021', 'clm-f022', 'stmt-2026-09');
    // The two-week X-ray was denied as a duplicate study, then resubmitted with the fracture diagnosis and paid.
    check('appt-f004', '2026-09-28', '2 weeks', 'clm-f031', 'clm-f032', 'stmt-2026-09', {status:'paid', split:[5600, 6720, 1680], reason:null,
      history:[posted(T('2026-09-30', '06:00'), 14000), [T('2026-10-14', '06:00'), 'adjudicated', 'denied', 'Denied: duplicate_service (same study within 14 days)'], [T('2026-10-20', '06:00'), 'resubmitted', 'reprocessing', 'Resubmitted with the follow-up modifier and the fracture diagnosis'], [T('2026-11-04', '06:00', TZ), 'adjudicated', 'paid', 'Insurer paid $67.20, adjusted $56.00; you owe $16.80 (20% coinsurance)']]});
    check('appt-f005', '2026-10-05', '3 weeks', 'clm-f041', 'clm-f042', 'stmt-2026-10');
    // Six weeks: the cast comes off; that X-ray is still with the insurer at the clock.
    appt('appt-f006', 'prov-nakamura', T('2026-10-26', '10:30'), T('2026-10-26', '11:00'), 'follow_up', 'Cast removal and X-ray, 6 weeks', 'completed', {}, [[T('2026-10-05', '09:02'), 'booked'], [T('2026-10-26', '11:08'), 'completed', 'Visit completed']]);
    claim('clm-f051', 'visit', '2026-10-26', 'prov-nakamura', 'clinic-northlake-main', 'Office visit, established patient, level 3 (cast removal)', 'paid', 19500, 7800, 6700, 5000, null, 'stmt-2026-10',
      [posted(T('2026-10-28', '06:00'), 19500), [T('2026-11-11', '06:00', TZ), 'adjudicated', 'paid', 'Insurer paid $67.00, adjusted $78.00; you owe $50.00 (specialist copay)']]);
    claim('clm-f052', 'lab', '2026-10-26', 'prov-nakamura', 'clinic-northlake-main', 'X-ray, left wrist, 2 views', 'in_adjudication', 14000, 0, 0, 0, null, null,
      [posted(T('2026-10-28', '06:00'), 14000)]);

    // ---- hand therapy: three visits done, three booked; the 12-week orthopedic follow-up booked, with a waitlist ----
    const ht = (id, day, n, status, claimId, claimHistory) => {
      appt(id, 'prov-mendes', T(day, '16:00', day > '2026-11-01' ? TZ : undefined), T(day, '16:45', day > '2026-11-01' ? TZ : undefined), 'follow_up', 'Hand therapy, left wrist (visit ' + n + ' of 8)', status, {}, [[T('2026-10-27', '15:20'), 'booked'], ...(status === 'completed' ? [[T(day, '16:48', TZ), 'completed', 'Visit completed']] : [])]);
      if (claimId) claim(claimId, 'visit', day, 'prov-mendes', 'clinic-westhills', 'Hand therapy, therapeutic exercise and manual therapy (visit ' + n + ')', claimHistory.length > 1 ? 'paid' : 'in_adjudication', 18500, ...(claimHistory.length > 1 ? [6000, 8500, 4000] : [0, 0, 0]), null, null, claimHistory);
    };
    ht('appt-f101', '2026-11-02', 1, 'completed', 'clm-f101', [posted(T('2026-11-04', '06:00', TZ), 18500), [T('2026-11-17', '06:00', TZ), 'adjudicated', 'paid', 'Insurer paid $85.00, adjusted $60.00; you owe $40.00 (therapy copay)']]);
    ht('appt-f102', '2026-11-09', 2, 'completed', 'clm-f102', [posted(T('2026-11-11', '06:00', TZ), 18500)]);
    ht('appt-f103', '2026-11-16', 3, 'completed', 'clm-f103', [posted(T('2026-11-18', '06:00', TZ), 18500)]);
    ht('appt-f104', '2026-11-23', 4, 'booked', null);
    ht('appt-f105', '2026-11-30', 5, 'booked', null);
    ht('appt-f106', '2026-12-07', 6, 'booked', null);
    appt('appt-f007', 'prov-nakamura', T('2026-12-07', '10:30', TZ), T('2026-12-07', '11:00', TZ), 'follow_up', 'Fracture follow-up, 12 weeks', 'booked', {}, [[T('2026-10-26', '11:10'), 'booked']]);
    data.waitlist.push({waitlist_entry_id:'wl-f1', provider_id:'prov-nakamura', appointment_id:'appt-f007', earliest:T('2026-11-23', '08:00', TZ), latest:T('2026-12-04', '18:00', TZ), status:'waiting', offer:null, booked_appointment_id:null,
      created_at:T('2026-11-02', '17:05', TZ), updated_at:T('2026-11-02', '17:05', TZ), history:hist([[T('2026-11-02', '17:05', TZ), 'joined']])});
    slotFor('prov-nakamura', T('2026-11-30', '13:30', TZ), T('2026-11-30', '14:00', TZ), 'open');
    slotFor('prov-mendes', T('2026-11-24', '12:00', TZ), T('2026-11-24', '12:45', TZ), 'open');
    slotFor('prov-mendes', T('2026-11-30', '17:00', TZ), T('2026-11-30', '17:45', TZ), 'open');  // the slot the example schedule moves visit 5 to

    // ---- payments and statements: September paid down in October; the out-of-network read and two copays are past due ----
    data.payments.push(
      {payment_id:'pay-f901', at:T('2026-10-10', '19:42'), kind:'payment', amount_cents:28720, method:'portal_card_on_file', last4:'9034', allocations:[{claim_id:'clm-f001', amount_cents:7500}, {claim_id:'clm-f002', amount_cents:1740}, {claim_id:'clm-f011', amount_cents:5000}, {claim_id:'clm-f012', amount_cents:7800}, {claim_id:'clm-f021', amount_cents:5000}, {claim_id:'clm-f022', amount_cents:1680}], confirmation_number:'NLH-2F7A90C1E8', note:'Online payment, September statement'},
      {payment_id:'pay-f902', at:T('2026-11-12', '21:03', TZ), kind:'payment', amount_cents:5000, method:'portal_card_on_file', last4:'9034', allocations:[{claim_id:'clm-f041', amount_cents:5000}], confirmation_number:'NLH-B13D5E7A02', note:'Online payment'});
    // September statement (generated October 1, before any payment): every September charge at its state that day.
    stmt('stmt-2026-09', '2026-09-01', '2026-09-30', T('2026-10-01', '06:00'), false, ['clm-f001', 'clm-f002', 'clm-f003', 'clm-f004', 'clm-f011', 'clm-f012', 'clm-f013', 'clm-f021', 'clm-f022', 'clm-f031', 'clm-f032'], [], 54720, 0);
    // October statement (generated November 1): the October charges, the October payment, the out-of-network read and
    // the September 28 copay carried past due ($210.00 + $50.00), and the two-week X-ray shown at the denied amount it carried that day.
    stmt('stmt-2026-10', '2026-10-01', '2026-10-31', T('2026-11-01', '06:00'), true, ['clm-f041', 'clm-f042', 'clm-f051'], ['pay-f901'], 51680, 26000);

    // ---- threads: cast care, the work note, therapy scheduling, the out-of-network bill, stiffness after the cast ----
    thread('thr-f-clinic-0915', 'Work note after the wrist fracture', 'clinic', 'Northlake Health Main Campus', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-f002'}, [
      msg(T('2026-09-15', '07:40'), ...ELENA, 'Dr. Nakamura put a cast on my left wrist yesterday. My employer needs a note saying what I can and cannot do; I work at a desk but also restock shelves. Could you send one?'),
      msg(T('2026-09-16', '10:25'), 'clinic', 'Northlake Health Main Campus', 'Hello Elena, Dr. Nakamura signed a work accommodation note today: desk work as tolerated, no lifting over 5 pounds with the left hand and no restocking until the cast is off, about six weeks. It is under Letters in the portal; download it from there.'),
      msg(T('2026-09-16', '12:02'), ...ELENA, 'Got it, thank you.')
    ], [[T('2026-09-15', '07:40'), 'thread_opened'], [T('2026-09-16', '10:25'), 'staff_replied', 'Northlake Health Main Campus'], [T('2026-09-16', '12:02'), 'patient_replied'], [T('2026-09-21', '09:00'), 'closed', 'resolved']]);
    thread('thr-f-nurse-0916', 'Swelling and itching under the cast', 'nurse_line', 'Northlake Nurse Line', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-f003'}, [
      msg(T('2026-09-16', '21:15'), ...ELENA, 'Two days into the cast my fingers are puffy by evening and the skin under the cast itches badly. Is this normal, and is there anything I can do?'),
      msg(T('2026-09-17', '08:30'), 'nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Elena, some evening swelling is normal in the first week: keep the hand above your heart when you can, wiggle the fingers often, and ice over the cast for 15 minutes at a time. For the itch, cool air from a hair dryer on the low setting helps; never push anything inside the cast. Call the clinic the same day if the fingers go numb, pale or blue, or the pain climbs despite elevation.'),
      msg(T('2026-09-17', '12:48'), ...ELENA, 'Elevating helped overnight. Thanks, I will mention it at Monday\'s check.')
    ], [[T('2026-09-16', '21:15'), 'thread_opened'], [T('2026-09-17', '08:30'), 'staff_replied', 'Nurse Dana Whitcomb, RN'], [T('2026-09-17', '12:48'), 'patient_replied'], [T('2026-09-22', '09:00'), 'closed', 'resolved']]);
    thread('thr-f-nurse-0913', 'Pain the first night after the splint', 'nurse_line', 'Northlake Nurse Line', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-f001'}, [
      msg(T('2026-09-13', '06:10'), ...ELENA, 'I was splinted at urgent care yesterday for a broken wrist and barely slept; the ibuprofen and acetaminophen take the edge off for about three hours. Is there anything else safe to take until I see orthopedics on Monday?'),
      msg(T('2026-09-13', '09:05'), 'nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Elena, the first two nights are the worst. Keep the hand propped above your heart on pillows, ice over the splint 15 minutes every hour or two while awake, and stagger the two medicines so one is always working: ibuprofen with food, acetaminophen three hours later. Dr. Nakamura can discuss something stronger on Monday if you need it; most people do not after the bone is set.')
    ], [[T('2026-09-13', '06:10'), 'thread_opened'], [T('2026-09-13', '09:05'), 'staff_replied', 'Nurse Dana Whitcomb, RN'], [T('2026-09-15', '09:00'), 'closed', 'resolved']]);
    thread('thr-f-clinic-1020', 'Cast feels loose', 'clinic', 'Northlake Health Main Campus', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-f006'}, [
      msg(T('2026-10-20', '18:30'), ...ELENA, 'The swelling is gone and the cast now moves a little when I turn my hand. Should it be replaced before the October 26 visit, or is that normal at this stage?'),
      msg(T('2026-10-21', '10:10'), 'clinic', 'Northlake Health Main Campus', 'Hello Elena, Dr. Nakamura says a little play is expected once the swelling settles, and your last X-ray showed the bone bridging, so the cast can stay until the 26th when it comes off. If it slides more than a finger-width or rubs the skin raw, come in sooner.'),
      msg(T('2026-10-21', '12:05'), ...ELENA, 'Thanks, I will keep the 26th.')
    ], [[T('2026-10-20', '18:30'), 'thread_opened'], [T('2026-10-21', '10:10'), 'staff_replied', 'Northlake Health Main Campus'], [T('2026-10-21', '12:05'), 'patient_replied'], [T('2026-10-27', '09:00'), 'closed', 'resolved']]);
    thread('thr-f-sched-1027', 'Hand therapy schedule', 'clinic', 'Northlake West Hills Physical Therapy', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-f101'}, [
      msg(T('2026-10-27', '08:05'), ...ELENA, 'Dr. Nakamura referred me for hand therapy now that the cast is off. Can I have Monday late afternoons? I finish work at 3:30.'),
      msg(T('2026-10-27', '15:22'), 'clinic', 'Northlake West Hills Scheduling', 'Hello Elena, Tiago Mendes has Mondays at 4:00 pm. We have booked you from November 2 through December 7 (six visits) and will add the last two once he has seen you. Please give 24 hours notice to change a visit.'),
      msg(T('2026-10-28', '07:50'), ...ELENA, 'Perfect, thank you.')
    ], [[T('2026-10-27', '08:05'), 'thread_opened'], [T('2026-10-27', '15:22'), 'staff_replied', 'Northlake West Hills Scheduling'], [T('2026-10-28', '07:50'), 'patient_replied'], [T('2026-11-02', '09:00', TZ), 'closed', 'resolved']]);
    thread('thr-f-billing-1030', 'Out-of-network radiology charge from September 12', 'billing_office', 'Northlake Billing Office', 'open', 'patient', null, {claim_id:'clm-f003', appointment_id:'appt-f001'}, [
      msg(T('2026-10-30', '20:12'), ...ELENA, 'My statement has $210.00 for "radiology interpretation, out of network" from my urgent care visit on September 12, marked denied. I went to a Northlake clinic that is in my network and nobody told me the X-ray would be read by an outside company. Why am I being billed out of network, and what can I do?'),
      msg(T('2026-11-03', '11:30', TZ), 'billing_office', 'Northlake Billing Office', 'Hi Elena, the X-ray was read by Columbia Imaging Associates, a radiology group that is not in the Cascade network, and Cascade has no agreement with them, so Cascade denied the charge and the group billed you the whole $210.00. You did not choose that provider, so this is the kind of charge the No Surprises Act protects against for care at an in-network facility. We have asked the group to rebill the claim at the in-network rate, and we have asked Cascade to reprocess it under the surprise-billing rules; the member number is on your card if you want to call them too.'),
      msg(T('2026-11-14', '09:40', TZ), 'billing_office', 'Northlake Billing Office', 'Update: the group has declined to rebill and says the charge stands. Our recommendation is to submit a fee waiver request on this charge in the portal (Billing, then the charge), which routes it to our patient advocate, and to file a complaint with Cascade in parallel. The charge is marked past due on the November statement by the automated process; it will not go to collections while a waiver request is open.', false)
    ], [[T('2026-10-30', '20:12'), 'thread_opened'], [T('2026-11-03', '11:30', TZ), 'staff_replied', 'Northlake Billing Office'], [T('2026-11-14', '09:40', TZ), 'staff_replied', 'Northlake Billing Office']]);
    thread('thr-f-nurse-1110', 'Stiff fingers and night pain after the cast came off', 'nurse_line', 'Northlake Nurse Line', 'open', 'patient', null, {claim_id:null, appointment_id:'appt-f104'}, [
      msg(T('2026-11-10', '06:55', TZ), ...ELENA, 'The cast came off two weeks ago and I have had two hand therapy visits. My fingers are still stiff in the morning and the wrist aches at night. Is this expected, and can I keep taking ibuprofen?'),
      msg(T('2026-11-10', '16:35', TZ), 'nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Elena, yes: stiffness and night aching are the usual course for the first month after a cast, and they improve with the therapy exercises. Ibuprofen 600 mg with food up to three times a day is fine for another two weeks; after that, acetaminophen. Do the home exercises Tiago gave you twice a day, and warm water before the morning session helps the stiffness.'),
      msg(T('2026-11-12', '09:10', TZ), 'nurse_line', 'Nurse Dana Whitcomb, RN', 'Following up: Dr. Nakamura reviewed the six-week X-ray and is happy with the alignment; the formal report will post under Test Results once the radiologist signs it. Keep the December 7 follow-up.', false)
    ], [[T('2026-11-10', '06:55', TZ), 'thread_opened'], [T('2026-11-10', '16:35', TZ), 'staff_replied', 'Nurse Dana Whitcomb, RN'], [T('2026-11-12', '09:10', TZ), 'staff_replied', 'Nurse Dana Whitcomb, RN']]);

    // ---- clinical records: the X-ray reports, the medicines, the tetanus booster, the letters ----
    const xray = (id, day, hm, apptId, claimId, orderedBy, provId, impression, flag, comment, read) => ({result_id:id, name:'X-ray, left wrist' + (day === '2026-09-12' ? ', 3 views' : ', 2 views'), collected_at:T(day, hm), released_at:T(nextDay(day, 1), '10:40'), ordered_by:orderedBy, provider_id:provId, appointment_id:apptId, claim_id:claimId, status:'final',
      components:[comp('Impression', impression, null, null, flag)], comment, read});
    data.records.results.push(
      {result_id:'res-2025-02-cmp', name:'Comprehensive metabolic panel and lipid panel', collected_at:T('2025-02-11', '09:20'), released_at:T('2025-02-12', '15:10'), ordered_by:'Camila Reyes, PA-C', provider_id:'prov-reyes', appointment_id:'appt-h01', claim_id:'clm-h012', status:'final',
        components:[comp('Glucose', '88', 'mg/dL', '70 - 99'), comp('Creatinine', '0.72', 'mg/dL', '0.50 - 1.10'), comp('ALT', '19', 'U/L', '7 - 35'), comp('Total cholesterol', '176', 'mg/dL', '< 200'), comp('LDL cholesterol', '101', 'mg/dL', '< 100', 'high'), comp('HDL cholesterol', '63', 'mg/dL', '> 50')], comment:'All normal apart from an LDL just over goal; no action.', read:true},
      {result_id:'res-2026-02-cmp', name:'Comprehensive metabolic panel and lipid panel', collected_at:T('2026-02-10', '09:20'), released_at:T('2026-02-11', '15:00'), ordered_by:'Camila Reyes, PA-C', provider_id:'prov-reyes', appointment_id:'appt-h05', claim_id:'clm-h052', status:'final',
        components:[comp('Glucose', '90', 'mg/dL', '70 - 99'), comp('Creatinine', '0.74', 'mg/dL', '0.50 - 1.10'), comp('ALT', '21', 'U/L', '7 - 35'), comp('Total cholesterol', '171', 'mg/dL', '< 200'), comp('LDL cholesterol', '96', 'mg/dL', '< 100'), comp('HDL cholesterol', '65', 'mg/dL', '> 50')], comment:null, read:true},
      xray('res-2026-09-12-xray', '2026-09-12', '11:48', 'appt-f001', 'clm-f002', 'Dr. Samir Ahmed, MD', 'prov-ahmed', 'Displaced extra-articular fracture of the distal left radius with 20 degrees of dorsal angulation and 3 mm of shortening. Ulnar styloid intact. No carpal injury.', 'high', 'Splinted in urgent care; orthopedic reduction arranged for Monday.', true),
      xray('res-2026-09-21-xray', '2026-09-21', '08:40', 'appt-f003', 'clm-f022', 'Dr. Keiko Nakamura, MD', 'prov-nakamura', 'Post-reduction alignment maintained: 4 degrees of volar tilt, no further shortening. Cast intact.', 'normal', 'Alignment acceptable. Continue cast; recheck in one week.', true),
      xray('res-2026-09-28-xray', '2026-09-28', '08:40', 'appt-f004', 'clm-f032', 'Dr. Keiko Nakamura, MD', 'prov-nakamura', 'Alignment unchanged from September 21. Early periosteal callus.', 'normal', 'Stable. Recheck in one week.', true),
      xray('res-2026-10-05-xray', '2026-10-05', '08:40', 'appt-f005', 'clm-f042', 'Dr. Keiko Nakamura, MD', 'prov-nakamura', 'Alignment maintained; bridging callus across the fracture line.', 'normal', 'Healing as expected. Cast to stay until six weeks; no further weekly films needed.', true),
      xray('res-2026-10-26-xray', '2026-10-26', '10:42', 'appt-f006', 'clm-f052', 'Dr. Keiko Nakamura, MD', 'prov-nakamura', 'Healed fracture of the distal left radius in acceptable alignment (2 degrees of volar tilt). Cast removed.', 'normal', 'Removable wrist brace for two weeks when out; hand therapy referral placed. Follow-up at twelve weeks.', false));
    data.records.medications.push(
      {medication_id:'med-ibuprofen-600', name:'Ibuprofen 600 mg tablet', instructions:'Take 1 tablet by mouth every 8 hours as needed for wrist pain, with food.', prescribed_by:'Dr. Keiko Nakamura, MD', provider_id:'prov-nakamura', started_on:'2026-09-14', status:'active', refills_left:1, last_filled_on:'2026-10-27'},
      {medication_id:'med-acetaminophen', name:'Acetaminophen 500 mg tablet', instructions:'Take 2 tablets by mouth every 6 hours as needed for pain; no more than 6 tablets a day.', prescribed_by:'Dr. Samir Ahmed, MD', provider_id:'prov-ahmed', started_on:'2026-09-12', status:'active', refills_left:0, last_filled_on:'2026-09-12'},
      {medication_id:'med-sumatriptan', name:'Sumatriptan 50 mg tablet', instructions:'Take 1 tablet by mouth at the start of a migraine; may repeat once after 2 hours. No more than 9 days a month.', prescribed_by:'Camila Reyes, PA-C', provider_id:'prov-reyes', started_on:'2025-04-22', status:'active', refills_left:3, last_filled_on:'2026-10-30'},
      {medication_id:'med-clobetasol', name:'Clobetasol 0.05% cream', instructions:'Apply a thin layer to the rash twice daily for up to two weeks.', prescribed_by:'Dr. Luis Castellanos, MD', provider_id:'prov-castellanos', started_on:'2025-07-08', status:'discontinued', refills_left:0, last_filled_on:'2025-07-08'});
    data.records.immunizations.push(
      {immunization_id:'imm-tdap-2026', name:'Tdap (tetanus, diphtheria, pertussis), booster after injury', given_on:'2026-09-12', location:'Northlake Health Main Campus'},
      {immunization_id:'imm-flu-2025', name:'Influenza vaccine, quadrivalent', given_on:'2025-10-07', location:'Northlake Health Main Campus'},
      {immunization_id:'imm-covid-2024', name:'COVID-19 vaccine, 2024-2025 formula', given_on:'2024-10-22', location:'Northlake Pharmacy, Main Campus'});
    data.records.health_issues.push(
      {issue_id:'iss-fracture', name:'Closed fracture of the distal left radius', noted_on:'2026-09-12', status:'active'},
      {issue_id:'iss-migraine', name:'Migraine without aura', noted_on:'2023-11-14', status:'active'},
      {issue_id:'iss-dermatitis', name:'Contact dermatitis, forearms', noted_on:'2025-07-08', status:'resolved'});
    data.records.letters.push(
      {letter_id:'ltr-2026-09-cast', title:'Cast care instructions', date:'2026-09-14', author:'Dr. Keiko Nakamura, MD', body:'Elena Varga (MRN NLH-287430), left short-arm cast applied September 14, 2026 after closed reduction of a distal radius fracture.\n\nKeep the cast dry: cover it with a bag sealed above the elbow when showering. Keep the hand above the heart as much as possible for the first week and move the fingers often. Do not push anything inside the cast. Take ibuprofen with food; acetaminophen may be added.\n\nCall the clinic the same day for fingers that are numb, pale or blue, swelling that does not settle with elevation, pain that climbs despite medicine, or a cracked or loose cast.\n\nX-rays weekly for three weeks and at six weeks, when the cast is expected to come off.\n\nKeiko Nakamura, MD'},
      {letter_id:'ltr-2026-09-work', title:'Work accommodation note', date:'2026-09-16', author:'Dr. Keiko Nakamura, MD', body:'To whom it may concern,\n\nElena Varga is under my care for a fracture of the left wrist treated with a cast on September 14, 2026. She may perform desk work as tolerated. She should not lift more than 5 pounds with the left hand, restock shelves, or do repetitive gripping with the left hand until the cast is removed, expected around October 26, 2026, after which restrictions will be reviewed.\n\nKeiko Nakamura, MD\nOrthopedics, Northlake Health Main Campus'},
      {letter_id:'ltr-2026-10-therapy', title:'Referral to hand therapy', date:'2026-10-26', author:'Dr. Keiko Nakamura, MD', body:'To whom it may concern,\n\nElena Varga (MRN NLH-287430) is referred to Northlake West Hills Physical Therapy for hand therapy after a healed distal left radius fracture (cast removed October 26, 2026): range of motion, grip strengthening and a home program, up to 8 visits over 8 weeks. Avoid loading in extremes of wrist extension for the first two weeks.\n\nKeiko Nakamura, MD'});
  }
};
