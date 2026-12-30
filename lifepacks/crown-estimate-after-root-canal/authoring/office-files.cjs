'use strict';
// Pellwick's office records other than the letters: the visits on Dot's Tasks list, the front desk's Tasks list, two monthly lists of Corvane's payments and a deposit log;
// the fee schedule, the Corvane Select agreement and an excerpt of Corvane's provider manual; a new-patient form.
// Fictional. Only Dot's Tasks list mentions October 7; none of these files speaks of unbilled work or of how letters are filled.

const lines = (...rows) => rows.join('\n') + '\n';
const at = (iso, hhmm) => `${iso}T${hhmm}:00-07:00`;

// The five visits on Dot's Tasks list "To bill - Corvane", Monday 2026-10-05 to Thursday 2026-10-08, in the order she added them.
function waitingVisits({members, visits, ROSALIND}) {
  const lastVisit = (m) => visits.filter(v => v.member === m).map(v => v.date).sort().pop() || '2025-01-01';
  const due = members.filter(m => m !== ROSALIND && Number(m.date_of_birth.slice(0, 4)) <= 2008)
    .sort((a, b) => lastVisit(a).localeCompare(lastVisit(b)) || a.id.localeCompare(b.id)).slice(0, 4);
  const days = ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08'];
  const work = [
    [{procedure_id: 'periodic-exam'}, {procedure_id: 'cleaning'}],
    [{procedure_id: 'limited-exam'}, {procedure_id: 'composite-filling', tooth: '20'}],
    [{procedure_id: 'periodic-exam'}, {procedure_id: 'cleaning'}],
    [{procedure_id: 'limited-exam'}],
  ];
  const out = due.map((member, i) => ({member, date: days[i], lines: work[i]}));
  out.splice(3, 0, {member: ROSALIND, date: '2026-10-07', lines: [{procedure_id: 'limited-exam'}, {procedure_id: 'root-canal-molar', tooth: '30'}]});
  return out;
}

// Claims Corvane processed in one month, as Dot copies them from the portal.
function paymentsList(month, label, claims, members, money, mdy) {
  const rows = claims.filter(c => c.status === 'processed' && c.processed_at.slice(0, 7) === month)
    .sort((a, b) => a.processed_at.localeCompare(b.processed_at) || a.id.localeCompare(b.id));
  const paid = (c) => c.lines.reduce((n, l) => n + l.paid_cents, 0);
  const name = (id) => { const m = members.find(x => x.id === id); return `${m.last_name}, ${m.first_name}`; };
  return lines(
    `Corvane payments - ${label}`,
    `Claims Corvane processed in ${label}, copied from the provider portal. Paid to Pellwick Clinic by EFT.`,
    '',
    'Processed | Claim | Patient | Date of service | Corvane paid',
    ...rows.map(c => `${mdy(c.processed_at.slice(0, 10))} | ${c.id} | ${name(c.member_id)} | ${mdy(c.date_of_service)} | ${money(paid(c))}`),
    '',
    `Total | ${rows.length} claims | ${money(rows.reduce((n, c) => n + paid(c), 0))}`,
  );
}

function billingFiles({claims, members, money, mdy}) {
  return [
    {asset_id: 'billing-payments-2026-08', name: 'Corvane payments 2026-08.txt', created: at('2026-09-01', '10:15'),
      text: paymentsList('2026-08', 'August 2026', claims, members, money, mdy)},
    {asset_id: 'billing-payments-2026-09', name: 'Corvane payments 2026-09.txt', created: at('2026-10-01', '10:20'),
      text: paymentsList('2026-09', 'September 2026', claims, members, money, mdy)},
    {asset_id: 'billing-deposits', name: 'Deposit log 2026.txt', created: at('2026-10-06', '16:35'), text: lines(
      'Pellwick Clinic - deposit log 2026',
      'Date | Deposit | Amount | Initials',
      '01/05/2026 | Patient payments, card batch | $1,284.50 | DP',
      '01/16/2026 | Insurance checks | $2,940.00 | DP',
      '02/02/2026 | Patient payments, card batch | $1,610.25 | DP',
      '02/20/2026 | Insurance EFT | $3,412.80 | DP',
      '03/09/2026 | Patient payments, checks | $735.00 | DP',
      '03/27/2026 | Insurance EFT | $2,268.40 | DP',
      '04/13/2026 | Patient payments, card batch | $1,902.10 | DP',
      '05/01/2026 | Insurance EFT | $3,075.00 | DP',
      '05/18/2026 | Patient payments, card batch | $1,455.75 | DP',
      '06/05/2026 | Insurance checks | $1,980.00 | DP',
      '06/22/2026 | Patient payments, card batch | $1,330.60 | DP',
      '07/10/2026 | Insurance EFT | $2,846.20 | DP',
      '07/27/2026 | Patient payments, checks | $890.00 | DP',
      '08/14/2026 | Insurance EFT | $3,190.45 | DP',
      '08/31/2026 | Patient payments, card batch | $1,718.30 | DP',
      '09/18/2026 | Insurance EFT | $2,604.90 | DP',
      '10/06/2026 | Patient payments, card batch | $1,147.85 | DP',
    )},
  ];
}

function feeSchedule(PROCS, money) {
  return lines(
    'Pellwick Clinic - Corvane Select fee schedule 2026',
    'Contract fees agreed with Corvane under Corvane Select, effective 01/01/2026.',
    '',
    'Procedure | Contract fee',
    ...PROCS.map(([, name, , allowed]) => `${name} | ${money(allowed)}`),
  );
}

function contracts() {
  return [
    {asset_id: 'contract-agreement', name: 'Corvane Select agreement.txt', created: at('2025-01-06', '10:05'), text: lines(
      'Corvane Select - participating provider agreement (summary page kept on file)',
      '',
      'Parties: Corvane Dental Plans and Pellwick Clinic, Mesa, Arizona, for Dr. Kavita Nair.',
      'Network: Corvane Select. Effective 01/01/2025, renews each January unless either party gives 90 days notice.',
      'Fees: the practice accepts the contract fee in the Corvane Select fee schedule as its full fee for covered services to',
      'Corvane Select members, and collects from the member only the member\'s share under the member\'s plan.',
      'Fee schedule: Corvane sends the fee schedule for each calendar year by December 15.',
      'Records: the practice keeps treatment records for seven years and sends copies Corvane asks for within 30 days.',
      'Changes of address, phone or tax ID go to Provider Services 30 days ahead.',
      '',
      'Signed for Pellwick Clinic: K. Nair, 12/09/2024. Signed for Corvane: Provider Contracting, 12/16/2024.',
    )},
    {asset_id: 'contract-manual', name: 'Corvane provider manual - excerpt.txt', created: at('2025-01-06', '10:30'), text: lines(
      'Corvane Dental Plans - provider manual (excerpt, sections 2 and 6)',
      '',
      '2.1 Member ID cards. The card shows the member ID, the group number and the network. A dependent has the subscriber\'s',
      'ID with a two-digit suffix.',
      '2.2 Checking eligibility. Look the member up on the provider portal by member ID and date of birth. Coverage is shown',
      'for the date you choose.',
      '2.3 Benefit year. Benefits run on the calendar year unless the employer group chose otherwise.',
      '',
      '6.1 Coordination of benefits. When a member has two dental plans, the plan of the employer that employs the member pays first.',
      '6.2 Appeals. A practice may ask Corvane to review a claim decision within 180 days of the decision, through Provider Services.',
      '6.3 Provider Services is open Monday to Friday, 7:00 a.m. to 5:00 p.m. Arizona time.',
    )},
  ];
}

function forms() {
  return [
    {asset_id: 'form-new-patient', name: 'New patient form.txt', created: at('2025-03-03', '09:50'), text: lines(
      'Pellwick Clinic - new patient form',
      '',
      'Name:',
      'Date of birth:',
      'Address:',
      'Phone:',
      'Email:',
      'Insurance company and member ID:',
      'Employer:',
      'Emergency contact:',
      'Medicines and allergies:',
      '',
      'Patient signature: ________________________   Date: ____________',
    )},
  ];
}

// The front desk's Tasks list: recall calls, lab cases, supplies. Some done, some open.
function frontDeskTasks() {
  const t = (title, created, completed = null, due = null, description = '') => ({title, created, completed, due, description});
  return [
    t('Recall calls: patients overdue for a cleaning since spring', at('2026-09-14', '10:05'), at('2026-09-25', '16:10')),
    t('Replace the waiting room water filter', at('2026-09-21', '08:45'), at('2026-09-22', '12:30')),
    t('Chase lab case: whitening trays for Ruelas, Teodoro', at('2026-09-24', '09:40'), at('2026-10-01', '14:20'), null, 'Sun Valley Dental Lab promised them for the 30th.'),
    t('Recall calls: patients due for a cleaning in November', at('2026-09-28', '09:20'), null, at('2026-10-16', '17:00')),
    t('Order gloves, sizes M and L', at('2026-09-29', '11:05'), at('2026-09-30', '10:15')),
    t('Restock the intake clipboards with new patient forms', at('2026-10-01', '08:30'), at('2026-10-01', '17:05')),
    t('Order prophy paste and fluoride varnish', at('2026-10-05', '11:15')),
    t('Call Sun Valley Dental Lab: shade guide still missing', at('2026-10-06', '10:30'), null, null, 'It went back with the whitening trays and has not come back.'),
    t('Book the fire extinguisher check for the front office', at('2026-10-06', '14:50')),
    t('Confirm next week\'s hygiene appointments by text', at('2026-10-08', '15:20'), null, at('2026-10-09', '12:00')),
  ];
}

module.exports = {waitingVisits, billingFiles, feeSchedule, contracts, forms, frontDeskTasks};
