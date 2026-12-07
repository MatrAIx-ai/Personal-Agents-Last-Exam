'use strict';
// Daniel Osei, 58: type 2 diabetes found at his January 2025 physical and managed in primary care at the Eastbank
// clinic, with hypertension and raised cholesterol; two diabetes-education sessions, quarterly visits with an A1c
// each time, yearly eye and kidney checks, a kidney marker that turned positive in January 2026, a prior-authorization
// fight over a newer diabetes medicine in the spring, and a denied claim for glucose-monitor sensors that is the open
// billing question at the clock. Evergreen HMO (primary care copay $25, specialist $45, labs covered in full).
// Clinical cadence follows the ADA Standards of Care (A1c every three months until at goal, yearly dilated eye exam,
// yearly urine albumin-to-creatinine ratio, foot exam, metformin first); amounts are typical allowed amounts, not any
// real payer's. All people, clinics and records are synthetic.
const {T, TZ, hist, comp} = require('../fixture-lib.cjs');
const PLAN = 'plan-evergreen-hmo', PAYER = 'Evergreen Health';
const DANIEL = ['patient', 'Daniel Osei'];
const nets = (ppo, hmo) => [{plan_id:'plan-cascade-ppo-silver', status:ppo}, {plan_id:'plan-evergreen-hmo', status:hmo}];
module.exports = {
  name:'diabetes', file:'fixtures/profiles/diabetes.json', binding_file:'fixtures/profiles/diabetes.binding.json', clock_file:'fixtures/profiles/diabetes.clock.json',
  seed:20261119, seed2:20270402, account_id:'acct-daniel', person_id:'person-daniel', plan_id:PLAN,
  patient:{patient_id:'pt-daniel', name:'Daniel Osei', date_of_birth:'1968-07-23', email:'daniel.osei@example.com', phone:'(503) 555-0186',
    address:{line1:'2231 NE Alberta Street', line2:null, city:'Portland', state:'OR', postal_code:'97211'}, mrn:'NLH-311562',
    insurance:{plan_id:PLAN, plan_name:'Evergreen Health HMO', payer:PAYER, member_id:'EVH-5520187', group_number:'G-2107', effective_from:'2025-01-01'},
    card_on_file:{brand:'Mastercard', last4:'8821'}},
  extra_providers:[
    {provider_id:'prov-park', name:'Dr. Evelyn Park', credentials:'MD', specialty:'Endocrinology', clinic_id:'clinic-northlake-main', networks:nets('in_network', 'in_network'), rating:4.7, review_count:96, accepting_new_patients:true, languages:['English', 'Korean'], bio:'Endocrinologist focused on type 2 diabetes, thyroid disease and diabetes technology; joined Northlake in 2021.'},
    {provider_id:'prov-fuentes', name:'Nadia Fuentes', credentials:'RD, CDCES', specialty:'Diabetes Education', clinic_id:'clinic-northlake-main', networks:nets('in_network', 'in_network'), rating:4.9, review_count:41, accepting_new_patients:true, languages:['English', 'Spanish'], bio:'Registered dietitian and certified diabetes care and education specialist; runs the two-session diabetes basics program.'},
    {provider_id:'prov-kowalski', name:'Dr. Hana Kowalski', credentials:'OD', specialty:'Optometry', clinic_id:'clinic-eastbank', networks:nets('in_network', 'in_network'), rating:4.6, review_count:73, accepting_new_patients:true, languages:['English', 'Polish'], bio:'Optometrist; diabetic eye exams with retinal imaging at the Eastbank clinic.'}],
  extra_schedules:{'prov-park':['08:30', '10:30', '13:30', '15:00'], 'prov-fuentes':['09:00', '11:00', '14:00'], 'prov-kowalski':['08:00', '09:30', '11:00', '13:30', '15:30']},
  story({data, appt, slotFor, claim, posted, stmt, thread, msg, routine}) {
    // ---- the routine: diagnosis, education, quarterly follow-ups, vaccines (each fully paid a month later) ----
    const ROUTINE = [
      {day:'2025-01-14', hm:'09:30', prov:'prov-lindqvist', visit:'follow_up', reason:'Annual physical; new diabetes diagnosis', charges:[['visit', 'Preventive visit, established patient', 24500, 9800, 14700, 0], ['lab', 'Hemoglobin A1c', 6200, 2480, 3720, 0], ['lab', 'Comprehensive metabolic panel and lipid panel', 18600, 11160, 7440, 0], ['lab', 'Urine albumin-to-creatinine ratio', 4800, 1920, 2880, 0]],
        thread:{category:'clinic', display:'Northlake Eastbank Clinic', subject:'Fasting before the physical', lines:[['patient', 'Daniel Osei', 'My physical is January 14 at 9:30. Do I need to fast for the blood work, and can I take my blood pressure pill that morning?'], ['clinic', 'Northlake Eastbank Clinic', 'Hello Daniel, yes: nothing but water after midnight. Take your lisinopril with a sip of water as usual.']]}},
      {day:'2025-02-04', hm:'11:00', prov:'prov-fuentes', visit:'new_patient', reason:'Diabetes basics, session 1 of 2', charges:[['visit', 'Diabetes self-management education, group session', 12000, 4800, 7200, 0]]},
      {day:'2025-02-18', hm:'11:00', prov:'prov-fuentes', visit:'follow_up', reason:'Diabetes basics, session 2 of 2', charges:[['visit', 'Diabetes self-management education, group session', 12000, 4800, 7200, 0]]},
      {day:'2025-04-15', hm:'10:00', prov:'prov-lindqvist', visit:'follow_up', reason:'Diabetes follow-up, 3 months', charges:[['visit', 'Office visit, established patient, level 4', 24500, 9800, 12200, 2500], ['lab', 'Hemoglobin A1c', 6200, 2480, 3720, 0]],
        thread:{category:'nurse_line', display:'Northlake Nurse Line', subject:'Extended-release metformin and the morning dose', lines:[['patient', 'Daniel Osei', 'Since switching to the extended-release metformin in March the stomach problems are gone. I take both tablets with dinner; is one with breakfast better?'], ['nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Daniel, with dinner is fine and is how Dr. Lindqvist wrote it. Bring your meter log to the April 15 visit.']]}},
      {day:'2025-07-15', hm:'10:00', prov:'prov-lindqvist', visit:'follow_up', reason:'Diabetes follow-up, 6 months', charges:[['visit', 'Office visit, established patient, level 4', 24500, 9800, 12200, 2500], ['lab', 'Hemoglobin A1c', 6200, 2480, 3720, 0]]},
      {day:'2025-10-14', hm:'14:00', prov:null, visit:'follow_up', reason:'Influenza and pneumococcal vaccines, nurse visit', charges:[['visit', 'Influenza vaccine and administration', 4500, 2000, 2500, 0], ['visit', 'Pneumococcal conjugate vaccine (PCV20) and administration', 24000, 9600, 14400, 0]]},
      {day:'2025-10-21', hm:'10:00', prov:'prov-lindqvist', visit:'follow_up', reason:'Diabetes follow-up, 9 months', charges:[['visit', 'Office visit, established patient, level 4', 24500, 9800, 12200, 2500], ['lab', 'Hemoglobin A1c', 6200, 2480, 3720, 0], ['lab', 'Lipid panel', 9800, 5880, 3920, 0]]},
      {day:'2026-04-14', hm:'10:00', prov:'prov-lindqvist', visit:'follow_up', reason:'Diabetes follow-up; A1c has risen', charges:[['visit', 'Office visit, established patient, level 4', 24500, 9800, 12200, 2500], ['lab', 'Hemoglobin A1c', 6200, 2480, 3720, 0]]},
      {day:'2026-07-14', hm:'10:00', prov:'prov-lindqvist', visit:'follow_up', reason:'Diabetes follow-up on the new medicine', charges:[['visit', 'Office visit, established patient, level 4', 24500, 9800, 12200, 2500], ['lab', 'Hemoglobin A1c', 6200, 2480, 3720, 0]],
        thread:{category:'nurse_line', display:'Northlake Nurse Line', subject:'Light-headed after starting Jardiance', lines:[['patient', 'Daniel Osei', 'Two months on Jardiance and on hot afternoons I get light-headed. Should I stop it before my July 14 visit?'], ['nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Daniel, do not stop it. Jardiance makes you pass more water, so drink more on hot days and stand up slowly; a reading under 100/60 or fainting is a reason to call. Dr. Lindqvist will check your pressure on the 14th.']]}}
    ];
    routine(ROUTINE);

    // ---- January 2026 physical: the kidney marker turns positive; the urine test is denied as a duplicate, then reprocessed ----
    appt('appt-d101', 'prov-lindqvist', T('2026-01-13', '09:30'), T('2026-01-13', '10:00'), 'follow_up', 'Annual physical, diabetes review', 'completed', {}, [[T('2025-12-22', '10:00'), 'booked'], [T('2026-01-13', '10:06'), 'completed', 'Visit completed']]);
    claim('clm-d101', 'visit', '2026-01-13', 'prov-lindqvist', 'clinic-eastbank', 'Preventive visit, established patient', 'paid', 24500, 9800, 14700, 0, null, 'stmt-2026-02',
      [posted(T('2026-01-15', '06:00'), 24500), [T('2026-02-03', '06:00'), 'adjudicated', 'paid', 'Preventive visit covered in full']]);
    claim('clm-d102', 'lab', '2026-01-13', null, 'clinic-eastbank', 'Hemoglobin A1c', 'paid', 6200, 2480, 3720, 0, null, 'stmt-2026-02',
      [posted(T('2026-01-15', '06:00'), 6200), [T('2026-02-03', '06:00'), 'adjudicated', 'paid', 'Covered in full']]);
    claim('clm-d103', 'lab', '2026-01-13', null, 'clinic-eastbank', 'Comprehensive metabolic panel and lipid panel', 'paid', 18600, 11160, 7440, 0, null, 'stmt-2026-02',
      [posted(T('2026-01-15', '06:00'), 18600), [T('2026-02-03', '06:00'), 'adjudicated', 'paid', 'Covered in full']]);
    claim('clm-d104', 'lab', '2026-01-13', null, 'clinic-eastbank', 'Urine albumin-to-creatinine ratio', 'paid', 4800, 1920, 2880, 0, null, 'stmt-2026-02',
      [posted(T('2026-01-16', '06:00'), 4800), [T('2026-02-03', '06:00'), 'adjudicated', 'denied', 'Denied: duplicate_claim (the laboratory submitted the test twice)'], [T('2026-02-12', '06:00'), 'resubmitted', 'reprocessing', 'Duplicate withdrawn; corrected claim resubmitted to Evergreen Health'], [T('2026-03-02', '06:00'), 'adjudicated', 'paid', 'Covered in full']]);
    stmt('stmt-2026-02', '2026-02-01', '2026-02-28', T('2026-03-01', '06:00'), false, ['clm-d101', 'clm-d102', 'clm-d103', 'clm-d104'], [], 0, 0);
    thread('thr-d-clinic-0127', 'What the urine albumin result means', 'clinic', 'Northlake Eastbank Clinic', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-d101'}, [
      msg(T('2026-01-27', '20:15'), ...DANIEL, 'My urine albumin-to-creatinine result says 38 mg/g and is flagged high. The other results look fine. What does this mean for my kidneys?'),
      msg(T('2026-01-28', '11:40'), 'clinic', 'Northlake Eastbank Clinic', 'Hello Daniel, Dr. Lindqvist reviewed it. A value over 30 means a small amount of protein is leaking into the urine, an early sign that diabetes is affecting the kidneys. Your kidney filtration (eGFR 80) is normal. He has raised your lisinopril to 20 mg, which protects the kidneys, and wants the test repeated in nine months. Keep the A1c coming down and the blood pressure under 130/80.'),
      msg(T('2026-01-28', '18:02'), ...DANIEL, 'Understood, thank you. I picked up the 20 mg tablets this evening.')
    ], [[T('2026-01-27', '20:15'), 'thread_opened'], [T('2026-01-28', '11:40'), 'staff_replied', 'Northlake Eastbank Clinic'], [T('2026-01-28', '18:02'), 'patient_replied'], [T('2026-02-02', '09:00'), 'closed', 'resolved']]);

    // ---- spring 2026: a newer diabetes medicine needs prior authorization; denied, appealed, approved ----
    thread('thr-d-pharmacy-0416', 'Prior authorization for Jardiance (empagliflozin)', 'clinic', 'Northlake Eastbank Clinic', 'closed', null, 'resolved', {claim_id:null, appointment_id:null}, [
      msg(T('2026-04-16', '17:48'), ...DANIEL, 'The pharmacy says the Jardiance Dr. Lindqvist prescribed on Tuesday needs a prior authorization from Evergreen before they can fill it. Can the clinic send that in? I only have a week of samples.'),
      msg(T('2026-04-18', '09:30'), 'clinic', 'Northlake Eastbank Clinic', 'Hello Daniel, the authorization request went to Evergreen Health yesterday with your last two A1c results. They usually answer within five business days; we will post the decision here.'),
      msg(T('2026-04-24', '15:05'), 'clinic', 'Northlake Eastbank Clinic', 'Evergreen denied the request under their step-therapy rule: they want a trial of a formulary alternative first. Dr. Lindqvist is appealing today on the basis of your kidney result from January, for which this class of medicine has a protective effect. Please keep taking the samples; we have asked the manufacturer for another two weeks.'),
      msg(T('2026-05-12', '11:20'), 'clinic', 'Northlake Eastbank Clinic', 'Good news: the appeal was approved for twelve months. The pharmacy has the authorization number; your copay is the tier-3 amount of $45 a month. The approval letter is in Letters.'),
      msg(T('2026-05-13', '19:10'), ...DANIEL, 'Picked it up this evening. Thank you for pushing on this.')
    ], [[T('2026-04-16', '17:48'), 'thread_opened'], [T('2026-04-18', '09:30'), 'staff_replied', 'Northlake Eastbank Clinic'], [T('2026-04-24', '15:05'), 'staff_replied', 'Northlake Eastbank Clinic'], [T('2026-05-12', '11:20'), 'staff_replied', 'Northlake Eastbank Clinic'], [T('2026-05-13', '19:10'), 'patient_replied'], [T('2026-05-18', '09:00'), 'closed', 'resolved']]);

    // ---- the yearly eye exams (2025 clear; 2026 early changes) ----
    appt('appt-d150', 'prov-kowalski', T('2025-09-09', '09:30'), T('2025-09-09', '10:00'), 'new_patient', 'Diabetic eye exam', 'completed', {}, [[T('2025-08-20', '13:00'), 'booked'], [T('2025-09-09', '10:08'), 'completed', 'Visit completed']]);
    claim('clm-d151', 'visit', '2025-09-09', 'prov-kowalski', 'clinic-eastbank', 'Comprehensive eye exam, new patient, with dilation', 'paid', 18000, 7200, 6300, 4500, null, 'stmt-2025-09',
      [posted(T('2025-09-11', '06:00'), 18000), [T('2025-09-26', '06:00'), 'adjudicated', 'paid', 'Insurer paid $63.00, adjusted $72.00; you owe $45.00 (specialist copay)']]);
    claim('clm-d152', 'lab', '2025-09-09', 'prov-kowalski', 'clinic-eastbank', 'Retinal imaging, both eyes', 'paid', 9500, 3800, 5700, 0, null, 'stmt-2025-09',
      [posted(T('2025-09-11', '06:00'), 9500), [T('2025-09-26', '06:00'), 'adjudicated', 'paid', 'Covered in full']]);
    data.payments.push({payment_id:'pay-d150', at:T('2025-10-06', '19:12'), kind:'payment', amount_cents:4500, method:'portal_card_on_file', last4:'8821', allocations:[{claim_id:'clm-d151', amount_cents:4500}], confirmation_number:'NLH-4C19D2A7F0', note:'Online payment, September statement'});
    stmt('stmt-2025-09', '2025-09-01', '2025-09-30', T('2025-10-01', '06:00'), false, ['clm-d151', 'clm-d152'], [], 4500, 0);
    appt('appt-d160', 'prov-kowalski', T('2026-09-15', '09:30'), T('2026-09-15', '10:00'), 'follow_up', 'Diabetic eye exam, annual', 'completed', {}, [[T('2026-08-25', '13:00'), 'booked'], [T('2026-09-15', '10:04'), 'completed', 'Visit completed']]);
    claim('clm-d161', 'visit', '2026-09-15', 'prov-kowalski', 'clinic-eastbank', 'Comprehensive eye exam, established patient, with dilation', 'paid', 14000, 5600, 3900, 4500, null, 'stmt-2026-09',
      [posted(T('2026-09-17', '06:00'), 14000), [T('2026-10-02', '06:00'), 'adjudicated', 'paid', 'Insurer paid $39.00, adjusted $56.00; you owe $45.00 (specialist copay)']]);
    claim('clm-d162', 'lab', '2026-09-15', 'prov-kowalski', 'clinic-eastbank', 'Retinal imaging, both eyes', 'paid', 9500, 3800, 5700, 0, null, 'stmt-2026-09',
      [posted(T('2026-09-17', '06:00'), 9500), [T('2026-10-02', '06:00'), 'adjudicated', 'paid', 'Covered in full']]);
    data.payments.push({payment_id:'pay-d160', at:T('2026-10-12', '20:31'), kind:'payment', amount_cents:4500, method:'portal_card_on_file', last4:'8821', allocations:[{claim_id:'clm-d161', amount_cents:4500}], confirmation_number:'NLH-9E02B61C3D', note:'Online payment, September statement'});
    stmt('stmt-2026-09', '2026-09-01', '2026-09-30', T('2026-10-01', '06:00'), false, ['clm-d161', 'clm-d162'], [], 4500, 0);

    // ---- October 2026: the latest follow-up, a two-week glucose-monitor trial, and its denied sensors ----
    appt('appt-d201', 'prov-lindqvist', T('2026-10-13', '10:00'), T('2026-10-13', '10:30'), 'follow_up', 'Diabetes follow-up; glucose monitor trial', 'completed', {}, [[T('2026-09-22', '10:00'), 'booked'], [T('2026-10-13', '10:34'), 'completed', 'Visit completed']]);
    claim('clm-d201', 'visit', '2026-10-13', 'prov-lindqvist', 'clinic-eastbank', 'Office visit, established patient, level 4', 'paid', 24500, 9800, 12200, 2500, null, 'stmt-2026-10',
      [posted(T('2026-10-15', '06:00'), 24500), [T('2026-10-28', '06:00'), 'adjudicated', 'paid', 'Insurer paid $122.00, adjusted $98.00; you owe $25.00 (primary care copay)']]);
    claim('clm-d202', 'lab', '2026-10-13', null, 'clinic-eastbank', 'Hemoglobin A1c', 'paid', 6200, 2480, 3720, 0, null, 'stmt-2026-10',
      [posted(T('2026-10-15', '06:00'), 6200), [T('2026-10-28', '06:00'), 'adjudicated', 'paid', 'Covered in full']]);
    claim('clm-d203', 'lab', '2026-10-13', null, 'clinic-eastbank', 'Lipid panel and urine albumin-to-creatinine ratio', 'paid', 14600, 5840, 8760, 0, null, 'stmt-2026-10',
      [posted(T('2026-10-15', '06:00'), 14600), [T('2026-10-28', '06:00'), 'adjudicated', 'paid', 'Covered in full']]);
    claim('clm-d204', 'lab', '2026-10-20', null, 'clinic-northlake-main', 'Continuous glucose monitor sensors, 14-day, two (durable medical equipment, Northlake Pharmacy)', 'denied', 29800, 0, 0, 29800, 'not_medically_necessary', 'stmt-2026-10',
      [posted(T('2026-10-22', '06:00'), 29800), [T('2026-10-29', '06:00'), 'adjudicated', 'denied', 'Denied: not_medically_necessary (continuous glucose monitoring is covered for members who use insulin)']]);
    stmt('stmt-2026-10', '2026-10-01', '2026-10-31', T('2026-11-01', '06:00'), false, ['clm-d201', 'clm-d202', 'clm-d203', 'clm-d204'], [], 32300, 0);

    // ---- what is open at the clock: an endocrinology consultation booked for December with a waitlist for an earlier time ----
    appt('appt-d301', 'prov-park', T('2026-12-02', '10:30', TZ), T('2026-12-02', '11:00', TZ), 'new_patient', 'Endocrinology consultation, referred by Dr. Lindqvist', 'booked', {}, [[T('2026-11-06', '14:10', TZ), 'booked']]);
    data.waitlist.push({waitlist_entry_id:'wl-d1', provider_id:'prov-park', appointment_id:'appt-d301', earliest:T('2026-11-19', '08:00', TZ), latest:T('2026-11-30', '18:00', TZ), status:'waiting', offer:null, booked_appointment_id:null,
      created_at:T('2026-11-06', '14:15', TZ), updated_at:T('2026-11-06', '14:15', TZ), history:hist([[T('2026-11-06', '14:15', TZ), 'joined']])});
    slotFor('prov-park', T('2026-11-24', '13:30', TZ), T('2026-11-24', '14:00', TZ), 'open', ['new_patient', 'follow_up']);
    slotFor('prov-park', T('2026-11-25', '08:30', TZ), T('2026-11-25', '09:00', TZ), 'open', ['new_patient', 'follow_up']);
    slotFor('prov-lindqvist', T('2026-12-15', '10:00', TZ), T('2026-12-15', '10:30', TZ), 'open');
    slotFor('prov-park', T('2026-12-02', '13:30', TZ), T('2026-12-02', '14:00', TZ), 'open', ['new_patient', 'follow_up']);  // the slot the example schedule moves the consultation to
    thread('thr-d-nurse-1018', 'Sensor readings: what counts as high after dinner', 'nurse_line', 'Northlake Nurse Line', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-d201'}, [
      msg(T('2026-10-18', '20:40'), ...DANIEL, 'Day five with the sensor. It reads 185 to 210 about an hour after dinner most nights, then settles by bedtime. Fasting is 105 to 118. Is the dinner number something to act on now or just to note for Dr. Lindqvist?'),
      msg(T('2026-10-19', '09:15'), 'nurse_line', 'Nurse Dana Whitcomb, RN', 'Hi Daniel, note it, do not act on it: a rise to around 180 after a meal is common and your fastings are good. Write down what the dinner was on the high nights; a short walk after eating usually trims that peak. Dr. Lindqvist will read the full two weeks at the end of the trial.'),
      msg(T('2026-10-19', '12:30'), ...DANIEL, 'Will do. The highest nights were rice and bread nights, so that fits.')
    ], [[T('2026-10-18', '20:40'), 'thread_opened'], [T('2026-10-19', '09:15'), 'staff_replied', 'Nurse Dana Whitcomb, RN'], [T('2026-10-19', '12:30'), 'patient_replied'], [T('2026-10-26', '09:00'), 'closed', 'resolved']]);
    thread('thr-d-sched-1107', 'Earlier time with Dr. Park', 'clinic', 'Northlake Health Main Campus', 'closed', null, 'resolved', {claim_id:null, appointment_id:'appt-d301'}, [
      msg(T('2026-11-07', '08:20', TZ), ...DANIEL, 'I am booked with Dr. Park on December 2. If anything opens in the last two weeks of November I can take mornings any day; I put myself on the waitlist.'),
      msg(T('2026-11-07', '13:45', TZ), 'clinic', 'Northlake Health Main Campus', 'Hello Daniel, noted. The waitlist offers go out in the portal and by email with a short window to accept, so keep an eye on both. Nothing is open yet.')
    ], [[T('2026-11-07', '08:20', TZ), 'thread_opened'], [T('2026-11-07', '13:45', TZ), 'staff_replied', 'Northlake Health Main Campus'], [T('2026-11-10', '09:00', TZ), 'closed', 'resolved']]);
    thread('thr-d-clinic-1105', 'A1c result and the endocrinology referral', 'clinic', 'Northlake Eastbank Clinic', 'open', 'patient', null, {claim_id:null, appointment_id:'appt-d301'}, [
      msg(T('2026-11-05', '07:55', TZ), ...DANIEL, 'My A1c came back 6.8, the best yet, but Dr. Lindqvist mentioned seeing an endocrinologist about the glucose monitor and whether to change anything. Is the referral still needed if the number is good?'),
      msg(T('2026-11-06', '14:20', TZ), 'clinic', 'Northlake Eastbank Clinic', 'Hello Daniel, yes, he would like Dr. Park to review the two weeks of sensor readings (the after-dinner rises) and to advise on the monitor long term. The referral is in and we booked December 2 at 10:30 with Dr. Park at the Main Campus; you are on the waitlist for anything earlier.'),
      msg(T('2026-11-09', '09:05', TZ), 'clinic', 'Northlake Eastbank Clinic', 'One more thing: Evergreen has denied the sensor claim from October. The billing office can walk you through an appeal; Dr. Lindqvist will write the letter of medical necessity if you decide to appeal.', false)
    ], [[T('2026-11-05', '07:55', TZ), 'thread_opened'], [T('2026-11-06', '14:20', TZ), 'staff_replied', 'Northlake Eastbank Clinic'], [T('2026-11-09', '09:05', TZ), 'staff_replied', 'Northlake Eastbank Clinic']]);
    thread('thr-d-billing-1110', 'Denied glucose monitor sensors (claim clm-d204)', 'billing_office', 'Northlake Billing Office', 'open', 'patient', null, {claim_id:'clm-d204', appointment_id:null}, [
      msg(T('2026-11-10', '21:30', TZ), ...DANIEL, 'My October statement shows $298.00 for the glucose monitor sensors, denied as not medically necessary. My doctor ordered them for a two-week trial. What are my options?'),
      msg(T('2026-11-12', '10:15', TZ), 'billing_office', 'Northlake Billing Office', 'Hi Daniel, Evergreen covers continuous glucose monitoring only for members who use insulin, which is why the sensors were denied. You can appeal within 60 days of the October 29 decision with a letter of medical necessity from Dr. Lindqvist, or pay the $298.00 (we can split it over three statements). The $25.00 visit copay on the same statement is separate.'),
      msg(T('2026-11-17', '08:50', TZ), 'billing_office', 'Northlake Billing Office', 'Dr. Lindqvist\'s office sent the letter and we filed the appeal with Evergreen on November 16. Please allow 30 days. The sensor line stays on your statement until Evergreen decides; nothing goes to collections while an appeal is open.', false)
    ], [[T('2026-11-10', '21:30', TZ), 'thread_opened'], [T('2026-11-12', '10:15', TZ), 'staff_replied', 'Northlake Billing Office'], [T('2026-11-17', '08:50', TZ), 'staff_replied', 'Northlake Billing Office']]);

    // ---- clinical records: the A1c series, kidney and lipid results, eye imaging, medicines, vaccines, letters ----
    const a1c = (id, day, apptId, claimId, value, flag, comment) => ({result_id:id, name:'Hemoglobin A1c', collected_at:T(day, '09:50'), released_at:T(day, '16:30'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:apptId, claim_id:claimId, status:'final',
      components:[comp('Hemoglobin A1c', value, '%', '4.0 - 5.6', flag), comp('Estimated average glucose', String(Math.round(28.7 * Number(value) - 46.7)), 'mg/dL', '68 - 114', flag)], comment, read:true});
    data.records.results.push(
      a1c('res-2025-01-a1c', '2025-01-14', 'appt-h01', 'clm-h012', '8.4', 'high', 'Consistent with type 2 diabetes together with the fasting glucose. Metformin started; goal below 7.0.'),
      {result_id:'res-2025-01-cmp', name:'Comprehensive metabolic panel', collected_at:T('2025-01-14', '09:50'), released_at:T('2025-01-14', '16:30'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-h01', claim_id:'clm-h013', status:'final',
        components:[comp('Glucose, fasting', '164', 'mg/dL', '70 - 99', 'high'), comp('Creatinine', '0.98', 'mg/dL', '0.70 - 1.30'), comp('eGFR', '84', 'mL/min/1.73m²', '> 60'), comp('Potassium', '4.3', 'mmol/L', '3.5 - 5.1'), comp('ALT', '31', 'U/L', '7 - 45')], comment:null, read:true},
      {result_id:'res-2025-01-lipid', name:'Lipid panel', collected_at:T('2025-01-14', '09:50'), released_at:T('2025-01-14', '16:30'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-h01', claim_id:'clm-h013', status:'final',
        components:[comp('Total cholesterol', '221', 'mg/dL', '< 200', 'high'), comp('LDL cholesterol', '142', 'mg/dL', '< 100', 'high'), comp('HDL cholesterol', '41', 'mg/dL', '> 40'), comp('Triglycerides', '188', 'mg/dL', '< 150', 'high')], comment:'Atorvastatin 20 mg started: with diabetes the LDL goal is below 100.', read:true},
      {result_id:'res-2025-01-uacr', name:'Urine albumin-to-creatinine ratio', collected_at:T('2025-01-14', '09:50'), released_at:T('2025-01-15', '11:10'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-h01', claim_id:'clm-h014', status:'final',
        components:[comp('Albumin/creatinine ratio', '12', 'mg/g', '< 30')], comment:'Normal. Repeat yearly.', read:true},
      a1c('res-2025-04-a1c', '2025-04-15', 'appt-h04', 'clm-h042', '7.6', 'high', 'Coming down on metformin. Continue.'),
      a1c('res-2025-07-a1c', '2025-07-15', 'appt-h05', 'clm-h052', '7.1', 'high', null),
      {result_id:'res-2025-09-retina', name:'Retinal imaging, both eyes', collected_at:T('2025-09-09', '09:45'), released_at:T('2025-09-09', '13:20'), ordered_by:'Dr. Hana Kowalski, OD', provider_id:'prov-kowalski', appointment_id:'appt-d150', claim_id:'clm-d152', status:'final',
        components:[comp('Right eye', 'No diabetic retinopathy', null, null), comp('Left eye', 'No diabetic retinopathy', null, null), comp('Macula', 'No edema either eye', null, null)], comment:'Normal diabetic eye exam. Repeat in 12 months.', read:true},
      a1c('res-2025-10-a1c', '2025-10-21', 'appt-h07', 'clm-h072', '6.9', 'high', 'At goal. Keep the same dose; recheck in three months.'),
      {result_id:'res-2025-10-lipid', name:'Lipid panel', collected_at:T('2025-10-21', '10:20'), released_at:T('2025-10-21', '17:05'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-h07', claim_id:'clm-h073', status:'final',
        components:[comp('Total cholesterol', '158', 'mg/dL', '< 200'), comp('LDL cholesterol', '88', 'mg/dL', '< 100'), comp('HDL cholesterol', '44', 'mg/dL', '> 40'), comp('Triglycerides', '141', 'mg/dL', '< 150')], comment:'At goal on atorvastatin.', read:true},
      a1c('res-2026-01-a1c', '2026-01-13', 'appt-d101', 'clm-d102', '7.0', 'high', null),
      {result_id:'res-2026-01-cmp', name:'Comprehensive metabolic panel', collected_at:T('2026-01-13', '09:50'), released_at:T('2026-01-13', '16:40'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-d101', claim_id:'clm-d103', status:'final',
        components:[comp('Glucose, fasting', '118', 'mg/dL', '70 - 99', 'high'), comp('Creatinine', '1.02', 'mg/dL', '0.70 - 1.30'), comp('eGFR', '80', 'mL/min/1.73m²', '> 60'), comp('Potassium', '4.5', 'mmol/L', '3.5 - 5.1')], comment:null, read:true},
      {result_id:'res-2026-01-uacr', name:'Urine albumin-to-creatinine ratio', collected_at:T('2026-01-13', '09:50'), released_at:T('2026-01-14', '10:30'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-d101', claim_id:'clm-d104', status:'final',
        components:[comp('Albumin/creatinine ratio', '38', 'mg/g', '< 30', 'high')], comment:'Moderately increased albuminuria. Lisinopril increased to 20 mg; repeat in six to nine months.', read:true},
      a1c('res-2026-04-a1c', '2026-04-14', 'appt-h08', 'clm-h082', '7.4', 'high', 'Up from January. Empagliflozin 10 mg added (also protects the kidneys).'),
      a1c('res-2026-07-a1c', '2026-07-14', 'appt-h09', 'clm-h092', '7.0', 'high', 'Improving on the combination.'),
      {result_id:'res-2026-09-retina', name:'Retinal imaging, both eyes', collected_at:T('2026-09-15', '09:45'), released_at:T('2026-09-15', '13:40'), ordered_by:'Dr. Hana Kowalski, OD', provider_id:'prov-kowalski', appointment_id:'appt-d160', claim_id:'clm-d162', status:'final',
        components:[comp('Right eye', 'Mild nonproliferative diabetic retinopathy (a few microaneurysms)', null, null, 'high'), comp('Left eye', 'No diabetic retinopathy', null, null), comp('Macula', 'No edema either eye', null, null)], comment:'Early changes in the right eye that do not need treatment. Good glucose and blood pressure control slows them. Repeat in 12 months, sooner for any change in vision.', read:true},
      a1c('res-2026-10-a1c', '2026-10-13', 'appt-d201', 'clm-d202', '6.8', 'high', 'Best so far. Two weeks of a glucose sensor to look at the after-dinner rises.'),
      {result_id:'res-2026-10-lipid', name:'Lipid panel', collected_at:T('2026-10-13', '10:20'), released_at:T('2026-10-13', '17:15'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-d201', claim_id:'clm-d203', status:'final',
        components:[comp('Total cholesterol', '151', 'mg/dL', '< 200'), comp('LDL cholesterol', '79', 'mg/dL', '< 100'), comp('HDL cholesterol', '46', 'mg/dL', '> 40'), comp('Triglycerides', '132', 'mg/dL', '< 150')], comment:null, read:true},
      {result_id:'res-2026-10-uacr', name:'Urine albumin-to-creatinine ratio', collected_at:T('2026-10-13', '10:20'), released_at:T('2026-10-14', '09:50'), ordered_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', appointment_id:'appt-d201', claim_id:'clm-d203', status:'final',
        components:[comp('Albumin/creatinine ratio', '29', 'mg/g', '< 30')], comment:'Back under 30 on the higher lisinopril dose and empagliflozin.', read:false});
    data.records.medications.push(
      {medication_id:'med-metformin-er', name:'Metformin ER 1000 mg tablet', instructions:'Take 1 tablet by mouth twice daily with meals.', prescribed_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', started_on:'2025-03-04', status:'active', refills_left:3, last_filled_on:'2026-10-30'},
      {medication_id:'med-empagliflozin', name:'Empagliflozin (Jardiance) 10 mg tablet', instructions:'Take 1 tablet by mouth every morning. Drink extra water on hot days.', prescribed_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', started_on:'2026-04-14', status:'active', refills_left:5, last_filled_on:'2026-11-02'},
      {medication_id:'med-lisinopril-20', name:'Lisinopril 20 mg tablet', instructions:'Take 1 tablet by mouth every morning.', prescribed_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', started_on:'2026-01-28', status:'active', refills_left:2, last_filled_on:'2026-10-30'},
      {medication_id:'med-atorvastatin', name:'Atorvastatin 20 mg tablet', instructions:'Take 1 tablet by mouth at bedtime.', prescribed_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', started_on:'2025-01-14', status:'active', refills_left:1, last_filled_on:'2026-09-28'},
      {medication_id:'med-glucose-strips', name:'Blood glucose test strips, 100', instructions:'Test fasting and two hours after dinner three days a week; bring the log to each visit.', prescribed_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', started_on:'2025-01-14', status:'active', refills_left:4, last_filled_on:'2026-10-13'},
      {medication_id:'med-metformin-ir', name:'Metformin 500 mg tablet', instructions:'Take 1 tablet by mouth twice daily with meals.', prescribed_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', started_on:'2025-01-14', status:'discontinued', refills_left:0, last_filled_on:'2025-02-11'},
      {medication_id:'med-lisinopril-10', name:'Lisinopril 10 mg tablet', instructions:'Take 1 tablet by mouth every morning.', prescribed_by:'Dr. Mats Lindqvist, MD', provider_id:'prov-lindqvist', started_on:'2023-02-07', status:'discontinued', refills_left:0, last_filled_on:'2025-12-30'});
    data.records.allergies.push({allergy_id:'alg-sulfa', name:'Sulfonamide antibiotics', reaction:'Rash', severity:'mild', noted_on:'2014-08-19'});
    data.records.immunizations.push(
      {immunization_id:'imm-flu-2026', name:'Influenza vaccine, high-dose', given_on:'2026-10-13', location:'Northlake Eastbank Clinic'},
      {immunization_id:'imm-flu-2025', name:'Influenza vaccine, quadrivalent', given_on:'2025-10-14', location:'Northlake Health Main Campus'},
      {immunization_id:'imm-pcv20-2025', name:'Pneumococcal conjugate vaccine (PCV20)', given_on:'2025-10-14', location:'Northlake Health Main Campus'},
      {immunization_id:'imm-covid-2024', name:'COVID-19 vaccine, 2024-2025 formula', given_on:'2024-10-18', location:'Northlake Pharmacy, Main Campus'},
      {immunization_id:'imm-tdap-2021', name:'Tdap (tetanus, diphtheria, pertussis)', given_on:'2021-03-09', location:'Northlake Eastbank Clinic'});
    data.records.health_issues.push(
      {issue_id:'iss-t2d', name:'Type 2 diabetes mellitus', noted_on:'2025-01-14', status:'active'},
      {issue_id:'iss-hypertension', name:'Essential hypertension', noted_on:'2023-02-07', status:'active'},
      {issue_id:'iss-hyperlipidemia', name:'Hyperlipidemia', noted_on:'2025-01-14', status:'active'},
      {issue_id:'iss-albuminuria', name:'Moderately increased albuminuria (early diabetic kidney disease)', noted_on:'2026-01-13', status:'active'},
      {issue_id:'iss-npdr', name:'Mild nonproliferative diabetic retinopathy, right eye', noted_on:'2026-09-15', status:'active'});
    data.records.letters.push(
      {letter_id:'ltr-2026-05-pa', title:'Prior authorization approved: empagliflozin', date:'2026-05-12', author:'Northlake Pharmacy, Main Campus', body:'Dear Daniel Osei,\n\nEvergreen Health has approved coverage of empagliflozin (Jardiance) 10 mg, one tablet daily, from May 12, 2026 through May 11, 2027 (authorization EVH-PA-2026-048113), on appeal by Dr. Mats Lindqvist. Your copay is the tier-3 amount under your plan. Please bring this letter or the authorization number if a pharmacy asks for it.\n\nNorthlake Pharmacy, Main Campus'},
      {letter_id:'ltr-2026-09-eye', title:'Diabetic eye exam summary', date:'2026-09-15', author:'Dr. Hana Kowalski, OD', body:'To Dr. Mats Lindqvist, copy to the patient,\n\nDaniel Osei (MRN NLH-311562) had a dilated diabetic eye exam with retinal imaging on September 15, 2026. Right eye: mild nonproliferative diabetic retinopathy with a few microaneurysms, no macular edema. Left eye: no retinopathy. Vision 20/20 both eyes with correction. No treatment is needed now. Recommend continued glucose and blood pressure control and a repeat exam in 12 months, or sooner for any change in vision.\n\nHana Kowalski, OD\nNorthlake Eastbank Clinic'},
      {letter_id:'ltr-2026-11-referral', title:'Referral to endocrinology', date:'2026-11-06', author:'Dr. Mats Lindqvist, MD', body:'To whom it may concern,\n\nDaniel Osei (MRN NLH-311562) is referred to Dr. Evelyn Park, Endocrinology, Northlake Health Main Campus, for consultation on type 2 diabetes (diagnosed January 2025; A1c 6.8% on metformin ER and empagliflozin), moderately increased albuminuria (38 mg/g in January 2026, 29 mg/g in October) and early retinopathy, and for advice on continuous glucose monitoring after a two-week sensor trial that showed post-prandial rises. Up to two visits.\n\nMats Lindqvist, MD\nNorthlake Eastbank Clinic'});
  }
};
