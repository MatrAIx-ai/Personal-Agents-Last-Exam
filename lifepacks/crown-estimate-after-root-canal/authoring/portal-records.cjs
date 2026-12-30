'use strict';
// Pellwick's Provider Services threads, the three plan booklets and Corvane's notices. Fictional.
// The practice writes on Ximena's working days (never a Wednesday); nothing here is about Rosalind Achebe.

const at = (iso, hhmm) => `${iso}T${hhmm}:00-07:00`;

function threads(claims, estimates) {
  const claimOn = (date) => claims.find(c => c.date_of_service >= date && c.member_id !== '60377125-00')?.id;
  const rows = [
    ['Estimate turnaround', null, [['2025-01-16', '10:20', 'practice', 'How long does an estimate usually take to be answered?'],
      ['2025-01-17', '09:05', 'corvane', 'Most estimates are answered within five to eight business days.']]],
    ['Paid amount on a filling', ['claim', claimOn('2025-03-03')], [['2025-03-20', '11:10', 'practice', 'Can you confirm the allowed amount used on this claim?'],
      ['2025-03-21', '14:30', 'corvane', 'The claim was priced at the Corvane Select allowed amount for the date of service.']]],
    ['Group number for Sonoran Freightways', null, [['2025-04-07', '09:40', 'practice', 'A patient gave us an old group number. Which one is current?'],
      ['2025-04-08', '10:15', 'corvane', 'The current group number is printed on the Eligibility page for each member.']]],
    ['Two estimates sent by mistake', ['estimate', estimates[3].id], [['2025-05-29', '15:00', 'practice', 'We may have sent this request twice. Should we cancel one?'],
      ['2025-05-30', '09:20', 'corvane', 'Only one request is on file for this member. No action is needed.']]],
    ['Address on remittances', null, [['2025-07-10', '13:25', 'practice', 'Please confirm the practice address you have on file.'],
      ['2025-07-11', '08:55', 'corvane', 'The address on file matches your Practice account page.']]],
    ['Claim status question', ['claim', claimOn('2025-08-04')], [['2025-08-21', '10:05', 'practice', 'This claim shows Processed. When will payment be sent?'],
      ['2025-08-22', '11:40', 'corvane', 'Payments for processed claims are sent in the next weekly payment run.']]],
    ['Booklet for Cholla Valley Credit Union', null, [['2025-10-02', '09:15', 'practice', 'Where can we find the plan booklet for Cholla Valley Credit Union?'],
      ['2025-10-03', '10:45', 'corvane', 'The booklet is under Documents for any member of the plan.']]],
    ['Holiday hours', null, [['2025-12-11', '14:10', 'practice', 'Will Provider Services be open on December 26?'],
      ['2025-12-12', '09:30', 'corvane', 'Provider Services is closed on December 25 and open on December 26.']]],
    ['Expired estimate', ['estimate', estimates[20].id], [['2026-02-12', '11:00', 'practice', 'The patient postponed. Is this estimate still usable?'],
      ['2026-02-13', '15:20', 'corvane', 'An estimate is valid for 180 days from its answer. After that, please request a new one.']]],
    ['Child turning fourteen', null, [['2026-04-16', '10:30', 'practice', 'Does fluoride stop at the fourteenth birthday or at the end of the year?'],
      ['2026-04-17', '09:10', 'corvane', 'The procedure lookup shows the age limit and whether it is payable on the date you enter.']]],
    ['Claim with two fillings', ['claim', claimOn('2026-06-01')], [['2026-06-18', '13:40', 'practice', 'Why does one line on this claim show a deductible?'],
      ['2026-06-19', '10:05', 'corvane', 'The deductible applies to the first basic service of the benefit year.']]],
    ['New phone system', null, [['2026-08-13', '16:05', 'practice', 'Our phone number will stay the same after the switch next week.'],
      ['2026-08-14', '09:25', 'corvane', 'Thank you. No change is needed on your account.']]],
  ];
  return rows.map(([subject, about, messages], i) => ({
    id: `th-${String(i + 1).padStart(2, '0')}`, subject, ...(about ? {about: {kind: about[0], id: about[1]}} : {}),
    messages: messages.map(([day, time, from, text]) => ({at: at(day, time), from, text})),
  }));
}

function documents(plans) {
  return plans.map(plan => ({id: `booklet-${plan.id.slice(5)}`, plan_id: plan.id, title: `${plan.name} booklet`, sections: [
    ['Who is covered', 'Employees, their spouses and their children each have their own member ID.'],
    ['Benefit year', 'The benefit year is the calendar year, January 1 to December 31.'],
    ['Network', 'Corvane Select dentists accept the Corvane Select allowed amount as their full fee for covered services.'],
    ['Deductible and yearly maximum', 'The Benefits summary and the Totals page show the deductible and the yearly maximum, and what is left of each.'],
    ['What Corvane pays', 'Corvane pays a share of the allowed amount by kind of service. The procedure lookup shows the share and the limits for each procedure.'],
    ['Estimates', 'A dentist can ask for an estimate before treatment. An estimate is not a promise of payment.'],
    ['Claims', 'Claims are paid under the benefit rules in force on the date of service, from what is left on the day the claim is processed.'],
  ].map(([heading, text]) => ({heading, text}))}));
}

function notices() {
  return [
    {id: 'notice-portal', title: 'Provider portal services', text: 'Eligibility, benefits, estimates, claims, documents and messages are available online.', posted_at: at('2025-01-06', '08:00')},
    {id: 'notice-holidays', title: 'Holiday schedule', text: 'Provider Services is closed on New Year\'s Day, Memorial Day, Independence Day, Labor Day, Thanksgiving and Christmas.', posted_at: at('2025-11-03', '08:00')},
    {id: 'notice-maintenance', title: 'Scheduled maintenance', text: 'The portal may be slow on Sunday mornings between 6 and 8 while systems are updated.', posted_at: at('2026-05-04', '08:00')},
  ];
}

module.exports = {threads, documents, notices};
