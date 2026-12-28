'use strict';

// Background documents filed alongside the decision records in evidence.cjs.
module.exports = function documents({ at, file }) {
  function update(code, originalSource, source, day, text, later, addendum) {
    file(code, at(day, '17:28'), text + '\n', 'vault', {
      originalSource, source, at: at(later, '15:06'), text: text + '\n\n' + addendum + '\n',
    });
  }
  function save(code, day, text, folder) {
    file(code, at(day, '17:28'), text + '\n', folder);
  }
  save('B-4317-04', '2026-05-01',
`PRAIRIE BANK / Joint checking ••4317 / K. and Y. Sato
April 1–30, 2026                                      USD
Balance forward                                 11,840.00
Credits                                          9,900.00
Outgoing payments                               (9,160.00)
Month end                                       12,580.00

Included in outgoing payments this cycle are the spring homeowners
renewal and three scheduled investment transfers. No maintenance fee.`);
  save('B-4317-05', '2026-06-01',
`Prairie Bank     Sato joint account ••4317     May 2026
Opening USD 12,580.00       Closing USD 12,910.00
Incoming 5,700.00           Outgoing 5,370.00
Interest credited 0.00     ATM fees 0.00

Your replacement debit card was activated on May 22. Recurring debits
set up using the bank routing and account numbers continue without
interruption. Keep this statement with your replacement card receipt.`);
  save('B-4317-06', '2026-07-01',
`PRAIRIE • June summary for checking ending 4317
June 1 carryover        $12,910.00
Payroll and credits       5,700.00
Withdrawals               5,480.00
June 30 closing         $13,130.00

Statement insert / holiday processing
Branches will close early on July 3. Mobile deposits made after the
posted cutoff will appear in the next processing cycle. The transaction
date on a receipt can precede the posting date on your statement.`);
  save('B-4317-07', '2026-08-01',
`Joint checking / 4317                   K. Sato & Y. Sato
Statement period July 1 through July 31                  USD
Start 13,130.00    Deposits 10,200.00    Paid out 9,980.00
End   13,350.00

July 16   Linden Trust     ACH credit     4,500.00
July 17   Investment wires (3)          (4,500.00)

Selected activity shown above reflects your large transaction alert
settings. To change the threshold, visit Alerts in online banking.`);
  save('B-4317-08', '2026-09-01',
`Prairie Bank  |  joint checking ••4317  |  August 2026
Balance at July close                  USD 13,350.00
Deposits                                    5,700.00
Debits                                     (5,950.00)
Balance carried into September             13,100.00

Your dispute on the duplicate pharmacy debit was resolved August 24.
The provisional adjustment is now permanent. You will see no further
credits in connection with case PB-803.`);
  save('B-9082-09', '2026-09-12',
`Sapphire • annual fee summary and September statement
Credit line ending 9082 / billing period Aug 12 to Sep 11

Previous balance $287.40     Payment received $287.40
New purchases    $136.20     Interest            $0.00
Balance due      $136.20     Pay by October 5

Payment source on file is Yuki’s individual account ending 5019.
Your annual fee is waived this year under the family card program.`);
  save('B-7780-09', '2026-09-30',
`PRAIRIE BANK    Personal savings ••7780    Yuki Sato
Three months ended September 30
Start $2,814.06 / deposits $300.00 / interest $6.11 / close $3,120.17

You elected quarterly statements for this savings account. Teaching
stipends are deposited directly by the center. No overdraft links or
sweeps are set up. For a monthly record, select activity by date in
the mobile app and choose Export.`);
  save('B-4317-84', '2026-08-04',
`Prairie Bank / Change of address confirmation
Kenji and Yuki Sato, joint checking ending 4317

As requested, we added the unit number to the address printed on your
checks. The next book will use the updated line. Existing checks remain
valid. Online delivery of statements remains enabled for both owners.
There is no charge for this correction. Reference CS-4461.`);

  save('P-2026-0402', '2026-04-02',
`Alder Cloud / Employee handbook / 1. Joining or changing teams
April revision, domestic staff

A change of reporting line takes effect on the date in People Directory.
Managers should agree on a handover period before requesting a move.
For the first payroll cycle, send time corrections to the manager of
record on the date the work was performed. Benefits elections carry
over between domestic departments.`);
  save('P-2026-0403', '2026-04-03',
`Alder Cloud   Section 2 • Flexible work and building access

Chicago staff can reserve desks ten working days ahead. Release a
reservation by 9 a.m. if plans change. Engineering leads may reserve
the incident room during a live interruption. Publish a coverage
contact before leaving the floor. A visitor badge is valid only for
the building printed on it and must be returned on departure.`);
  save('P-2026-0405', '2026-04-06',
`Employee handbook, April edition / Section 3
Outside appointments and gifts

Disclose a paid board seat before accepting the appointment. Include
the organization, anticipated hours and form of compensation. A
volunteer role at a school ordinarily needs no review. Contact Legal
if the school is negotiating a contract with Alder or asks you to
participate in a supplier selection committee.`);
  save('P-2026-0407', '2026-04-07',
`ALDER CLOUD     5. Leave administration / US payroll

Submit planned leave through the team calendar and People portal.
Calendar entries alone do not reach Payroll. For an unexpected absence,
let the duty manager know by the start of the shift. A manager should
record only the period of absence on the shared schedule. Medical
documents go directly to the leave administrator.`);
  save('P-2026-0408', '2026-04-08',
`Employee handbook / §6 Business travel
Applies to bookings made after April 1

Choose rail for trips under four hours where the timetable allows a
same-day return. The travel desk can authorize a hotel for an early
site opening. Attach an itemized receipt and the project billing code
to Concur. Personal extensions are permitted at the employee’s expense
and must be split off the hotel folio before submission.`);
  save('P-2026-0410', '2026-04-10',
`Alder handbook • Information retention • 7.3

Keep signed supplier acceptance records with the final order in the
purchasing system. Working versions can be removed after signoff unless
a hold applies. A notice from Legal extends the retention period until
the named custodian receives a written release. Ask Records about chat
exports before retiring a project room.`);
  save('P-2025-1218', '2025-12-18',
`Archived edition / 2025 / Personal investments
Section 4, quarter close

The routine window starts on the date in the earnings circular.
Automatic dividend elections already on file with Benefits follow
the plan administrator’s settlement timetable. Direct any question
about issuer availability to Compliance before placing a manual order.

Records copy. Next annual handbook revision scheduled for April 2026.`, 'archive-2025');
  save('Q-2026-0708', '2026-07-08',
`Benefits bulletin • July • Payroll deductions

Parking and transit changes submitted by the fifteenth will appear in
the following month’s commuter wallet. Employees returning from leave
should check their first pay stub before reloading the wallet manually.
Keep the receipt if a station machine charges you twice. Commuter funds
can be used for the employee’s fare only.`);
  save('Q-2026-0918', '2026-09-18',
`Concur submission / AC-9038 / Chicago engineering
Milwaukee operations visit, September 15–17

Two nights including local tax                $472.00
Round-trip rail                                $128.00
Meals hosted at site. No per diem requested.

Booked on my personal card when the travel desk couldn’t reissue the
ticket. Mira signed the site sheet on the last page. K. Sato
Submitted September 18 for manager review.`);
  save('Q-2026-0609', '2026-06-09',
`Alder Payroll / reimbursement detail
Report AC-6142, May planning meeting
Train $84.00, lodging $218.70, shuttle $19.50
Paid in June 9 off-cycle run     USD 322.20

The cab receipt marked duplicate was removed before approval. This
advice covers the corrected report. The Concur home screen can take
one business day to show the remittance number. Keep the final copy.`);

  save('H-2026-0218', '2026-02-18',
`Kitchen / second measurements
Sink wall 113 inches from trim to corner. Dishwasher opening a hair
under 24. Don’t order the end panel until Sam checks the floor slope.

Cabinet repair $475 labor, paint and primer $78. Yuki has the hardware
receipt in her school bag. Ask if they can do the sanding on a Tuesday
while both kids are out. Put the cat carrier in the bedroom first.`, 'archive-2026');
  update('H-2026-0624', 'summer-trip-budget', 'hotel-desk-confirmation', '2026-06-24',
`Summer trip envelope / Kenji
Two adult train tickets $164, Leo $41, Mina on my lap. Museum passes
from the library are good through Sunday. Hotel deposit $120 paid on
Yuki’s card in May. Balance at check-in $248 including city tax.

Bring the folding stroller. Call ahead about leaving our bags at the
desk on the last day. Save a little for the bakery by the station.`, '2026-06-26',
    'Hotel called back. The front desk can hold the bags until four.');
  update('H-2026-0927', 'furniture-receipts', 'returns-checklist', '2026-09-27',
`Dining room / September receipts
New table leaf $90, felt pads $8, borrowed drill from downstairs.
Left the original receipt under the warranty card. We returned one
chair on Saturday because the rails didn’t line up. Store credit only.

Try the narrow lamp on the bookcase before buying a new one. Check
with Yuki about the height when she gets back from her evening class.`, '2026-09-29',
    'Yuki tried the lamp. Return the spare shade with the drill on Friday.');
  save('B-0816-08', '2026-08-22',
`City North Energy • Service period ending August 18
Sato residence, condo meter 816
Electric supply and delivery     $133.80
Gas service                       $27.20
Total charged to utilities card  $161.00

Cooling use was highest during the first weekend of August. Your meter
was read remotely this cycle. No visit is scheduled. The next bill will
include the annual efficiency program credit.`, 'archive-2026');
  save('B-0816-09', '2026-09-21',
`September service statement / City North Energy
Meter 816, actual reading September 17
Electric $97.60 + gas $26.40 − efficiency credit $5.00 = $119.00

Paid by card on file. There is no amount outstanding for this address.
For the winter comparison report, the gas line includes the standing
meter charge. Your building receives a separate bill for common areas.`);
  save('H-2026-0325', '2026-03-25',
`Midwest Property & Home / Declarations enclosure
Condominium contents and improvements
Term April 8 through October 7, 2026
Premium for six months $820.00 / deductible $750.00

Your association covers the building exterior. Keep photographs of
changes to interior fixtures with this schedule. The new cabinet doors
do not require a separate rider. Renewal terms will be mailed in September.`);
  save('H-2026-0108', '2026-01-08',
`Lakeview Court Association / January owners’ meeting
Treasurer’s extract approved January 8

Monthly dues remain $350 per unit. Owners on the recurring Prairie plan
will see the payment on the fourth of each month. The roof inspection
is covered by last year’s maintenance fund. No special assessment was
voted. The next open meeting is in the library downstairs in April.`);
  save('H-2026-0522', '2026-05-22',
`Oakridge Daycare • Willow Room / May account copy
Mina Sato                         Regular tuition $1,100
Spring field trip paid separately at the classroom desk.

The May debit will run on the next working day after the holiday.
Please leave both emergency contacts on the pickup sheet even when
only one parent is collecting. Ana has a spare copy of the summer
calendar in the front office.`);
  save('H-2026-0902', '2026-09-02',
`Willow Room • fall printing and collage
Bring a labeled water bottle and a change of clothes in a cloth bag.
We have the first set of rollers. The classroom order for the rest
of the materials will be billed with October tuition.

Please hold off on buying a smock. We ordered two sizes and can swap
them at pickup. Send a note to Ana if fabric paint irritates your
child’s skin.`);
  save('H-2026-0828', '2026-08-28',
`Lake Orthodontics / Leo Sato / visit summary
Dr. Morales adjusted the upper wire this afternoon. Follow-up in six
weeks. Bring both retainers even if the lower tray still fits.

The office has the signed installment agreement. The first payment
was collected at reception. The accounts desk will confirm the next
automatic payment date with Yuki by phone after the insurance review.`);

  save('H-2026-0131', '2026-01-31',
`Alder Cloud / 2025 wage statement / employee copy
K. Sato, Illinois
Box 1 wages $168,400.00        Box 2 federal tax $28,720.00
Box 16 state wages $168,400.00

This export omits tax identification numbers. The original signed
statement is in the payroll portal. Use the corrected copy if a revised
form appears. The December commuter deduction is included in the annual
benefit reconciliation.`, 'archive-2026');
  save('B-7780-02', '2026-02-14',
`Prairie Bank / interest income / recipient copy
Tax year 2025     Yuki Sato     Savings account ending 7780
Interest paid $21.84     Federal tax withheld $0.00

The joint checking account earns no interest and is omitted from this
summary. A change in account ownership during the year can result in a
second notice. Keep both copies if the account titles differ.`, 'archive-2026');
  save('H-2026-0308', '2026-03-08',
`2025 dependent care / preparer questions
Mina attended Willow Room for the full school year. Ana sent the annual
receipt to Yuki. Provider ID is on the paper original. Two afternoon
sessions were paid directly to the sitter during staff training.

Pull the benefits statement before sending these totals to Jan. The
reimbursement printed on the last stub is the cumulative figure.`, 'archive-2026');
  save('H-2026-0413', '2026-04-13',
`Submission copy retained by the Sato household
Tax year 2025 / joint filing
Federal acknowledgment accepted April 12 at 19:14
Illinois acknowledgment accepted April 13 at 08:22

Jan returned the original custody statements in the blue envelope.
The extension request was never submitted. Keep the electronic receipt
with the signed authorization and check the address before next season.`, 'archive-2026');

  save('L-2025-1205', '2025-12-05',
`Linden Trust / plan enrollment confirmation
Standing quarterly reinvestment / Northstar Telecom
Election received December 3, 2025. Effective December 5.
Owner K. Sato / joint portfolio

Only income paid on the enrolled security is swept into the plan.
Additional purchases funded by bank transfer require separate orders.
For a change or suspension, contact the plans desk before the record date.`);
  save('L-2026-1001', '2026-10-01',
`Custody operations calendar / October–December 2026
September quarter advices will be released in batches from October 15.
Beneficiaries with electronic delivery can download a copy under Tax
Documents once the paying agent confirms settlement.

The service desk closes early on the last business day in December.
Allow an extra day for address changes received after noon Chicago time.`);
  save('H-2026-1007', '2026-10-07',
`October receipts / cash in the desk drawer
Saturday market $34 for apples, cider and two jars of honey. Repair
shop $18 to replace the zipper on Leo’s jacket. Paid both in cash.
There’s a ticket in the left pocket for the free adjustment next month.

Yuki took the rest of the small bills for the school bake sale. Ask
for the tin back before we put away the picnic things.`);

  save('Q-2026-0312', '2026-03-12',
`Chicago lab / seating walk-through
The two high benches have power but the wall sockets behind the printer
are on the same circuit. Facilities can move the printer on Friday.
Leave the aisle next to the door open for deliveries.

Mira has the spare cabinet keys. Put a label on the loaner monitors
before the interns arrive. There are six stands and only five cables.`, 'archive-2026');
  save('Q-2026-0617', '2026-06-17',
`Manager roundtable / notes for second session
Ask each lead to bring an example of a decision they reversed after a
customer call. The first session ran long because we tried to cover
all the quarterly numbers live. Send the charts out the night before.

Mira will take the first fifteen minutes. Kenji to collect questions
from the late shift and post a written recap next morning.`, 'archive-2026');
  update('Q-2026-0917', 'milwaukee-site-notes', 'facilities-followup', '2026-09-17',
`Milwaukee / end of visit
Loading bay signage is clear from the street. The night crew still
walks around to reception for a badge because the east reader is out
of service. Facilities has a replacement booked for Tuesday.

Send the annotated floor plan back to Mira. Hotel gave me a combined
folio for both nights. Rail receipts should be in the travel app.`, '2026-09-23',
    'Mira confirmed the east reader is working again. Leave the temporary signs up through Friday.');
  save('Q-2026-1008', '2026-10-09',
`Chicago engineering / holiday coverage draft
Take volunteers for Thanksgiving before assigning the weekend shifts.
Two people offered to cover Friday morning. We still need someone for
the handoff to the west coast team at noon.

Check leave balances on Monday. Keep December training off the final
week of the month so the support desk can finish its annual inventory.`);

  save('B-4317-03', '2026-04-01',
`Prairie Bank • March activity, joint demand account 4317
Opening $11,620.00   Total deposits $5,700.00
Total withdrawals $5,480.00   Closing $11,840.00

A merchant credit for the returned appliance appears under deposits,
with the date the store issued the credit. Look for “Riverside Parts”
on March 24. The related purchase appeared in February.`);
  save('B-4317-02', '2026-03-01',
`February 2026 • Kenji and Yuki Sato / Prairie 4317
We carried $11,470 into February and paid out $5,550 against incoming
funds of $5,700. The balance at midnight on February 28 was $11,620.

The annual safe deposit box rental went through on February 12. Access
hours have changed at the South Branch. Both named renters can still
request weekend access by appointment.`);
  save('B-4317-01', '2026-02-01',
`January statement ••4317, joint ownership
Prior statement balance     $11,270
Credits this month           $9,600
Payments made                $9,400
Closing on January 31       $11,470

Three outgoing orders on January 16 share a confirmation page. Select
an individual line in the online history to see the receiving firm’s
reference. Call the wire desk if you need a stamped copy.`, 'archive-2026');
  save('B-4317-12', '2026-01-02',
`Annual service summary / Prairie Bank
December 31 balance, joint checking 4317           USD 11,270.00
Overdraft items for calendar 2025                  None
Paper statement fees waived                       USD 36.00

A change in delivery preference takes effect with the next statement.
We retain seven years of prior copies for both owners online, even
after one owner elects paper delivery.`, 'archive-2026');
  save('B-9082-08', '2026-08-12',
`Sapphire, August close / Y. Sato ••9082
Fare adjustment at Union Station           −$8.60
Bright Hardware                           $196.00
Lakeside Books                            $100.00
New charges after credit                  $287.40

We received last month’s payment before the due date. Points for the
returned ticket have been deducted. Your next minimum is $25, due
September 5. Automatic payments remain off.`);
  save('B-9082-07', '2026-07-12',
`July insert for Sapphire cardmembers
Account 9082 has two cards eligible for lost luggage service. Report
a missing bag to the carrier first and ask for a written file number.
You can start a claim from the benefits page using either card.

For a shared itinerary, attach the page that lists each passenger.
One claim covers the party if the tickets were paid together.`);
  save('B-7780-06', '2026-06-30',
`Savings summary • Yuki Sato • 7780
April 1 $2,506.90. Stipend credits $300.00. Interest earned $7.16.
No withdrawals. June 30 $2,814.06.

Your teaching center changed its banking provider in May. Look for
North Arts Payroll in the incoming transfer list. The payer confirmed
that the new description will also appear on the annual earnings stub.`);
  save('B-7780-03', '2026-03-31',
`Prairie savings, first quarter / Y. Sato (7780)
On January 1 the account held $2,200. We received three deposits of
$100 each and added $6.90 interest on March 31. Available at quarter
end, $2,506.90. No holds or pending items.

Sign in from a browser to download your interest certificate for last
year. The mobile app shows only the current accrual.`, 'archive-2026');
  save('B-5019-09', '2026-10-01',
`Individual account statement • Y. Sato
Prairie Bank 5019 / September payments selected by customer
Sep 3  Sapphire card ending 9082     $287.40
Sep 9  Transit pass                   $45.00

This export covers the two payees in your saved filter. To order a
certified balance for a rental application, visit a branch with photo
identification. A filtered export cannot be certified.`);
  save('B-5019-10', '2026-10-05',
`Bill Pay receipt • Prairie 5019 / Yuki
Sapphire Card Services accepted $136.20 at 09:12 on October 5. The
reference on their side is SX481. We sent a one-time electronic
payment at your request on Friday. The card company has confirmed
receipt and no further action is needed on the September statement.
Save SX481 if you want to query the posting time.`);
  save('B-0816-07', '2026-07-22',
`City North Energy / July service / meter 816
Summer peak credit $8.00 applied to electric delivery of $139.00.
Gas $22.00. Charged to utilities card $153.00 on July 21.

We estimated the first week while the roof antenna was offline.
The reading on July 18 includes the full billing period and replaces
the estimate. Your usage chart now shows the corrected daily average.`);
  save('B-0816-06', '2026-06-22',
`Energy statement for the Sato residence
Meter 816 • June 18 reading
Gas, including delivery $25 / Electric $85 / Card receipt $110

A temporary access code will be needed for the basement inspection.
Please have the building manager call dispatch by noon the day before
the visit. The technician will leave a paper tag on each inspected
meter. No one needs to enter your unit.`);
  save('B-9082-12', '2025-12-13',
`Sapphire travel desk • Case S-403
We restored the miles used for the cancelled Chicago day trip to
your rewards account on December 12. You can see the change under
Adjustments on the December statement for the card ending 9082.

The museum portion was purchased separately. Bring the original
entry voucher to the visitor desk for an exchange before year end.`, 'archive-2025');
  save('B-4317-57', '2025-05-22',
`Prairie Bank notification preferences, saved May 22
K. Sato and Y. Sato • joint account ending 4317
Send a receipt to both owners for recurring debits above $250.
Send the monthly document notice to Kenji’s address. Each owner can
change the destination of personal card alerts independently.

We sent a test message to each address. You may discard the test
after checking that the sender is in your address book.`, 'archive-2025');

  save('P-2025-0311', '2025-03-11',
`Alder Cloud • Key cabinet procedure
The shift lead signs for both cabinet keys at handover. Leave one
in the sealed pouch at reception and record the seal number in the
night log. If the spare is used, ask the building supervisor to
witness resealing. Reception can issue a visitor badge while a lost
key is investigated. The visitor must remain with a badge holder.`, 'archive-2025');
  save('P-2025-0509', '2025-05-09',
`Purchasing authority / Chicago offices
Approvals attach to the cost center shown on the request. A manager
covering two centers should route any purchase shared between them
to the director. For urgent repairs, obtain a case number by phone
and attach the engineer’s report the next morning. Keep the failed
part until the supplier waives its right to inspect it.`, 'archive-2025');
  save('P-2025-0723', '2025-07-23',
`Field equipment loans • Engineering
A laptop may stay with the receiving team for up to ten working days
on a short loan. Inventory will request a new location after that.
Sign back in at the issuing desk on return, even if you have agreed
to pass the device to another colleague. The desk checks the charger,
closes your loan and issues a fresh receipt to the new borrower.`, 'archive-2025');
  save('P-2025-0908', '2025-09-08',
`Alder Cloud domestic travel • meal allowances
Breakfast counts as provided if included in the room charge. For an
early departure before the dining room opens, include the departure
time and the hotel schedule with the claim. A meal voucher accepted
from the airline reduces the allowance for the affected meal only.
Account for any unused balance when you close the report.`, 'archive-2025');
  save('P-2025-1106', '2025-11-06',
`Record of outside interests / annual review
Disclose a new advisory role within five working days of accepting
it. The reviewer may request a copy of the engagement letter with
client contact details masked. Retain the signed decision for the
duration of the appointment. Resubmit if the compensation changes
from a cash honorarium to shares or options during the year.`);
  save('P-2026-0106', '2026-01-06',
`Winter closure policy • Alder Chicago
Facilities posts a closure on the local line by 06:00. Anyone already
in transit may use the ground floor waiting area until trains resume.
A shift supervisor can approve a ride home if service has stopped.
Charge it to the local weather code and attach the transit bulletin.
Scheduled home shifts continue under the usual coverage arrangements.`);
  save('P-2026-0203', '2026-02-03',
`Payroll instructions / voluntary deductions
Employees can send part of each paycheck to a qualified education
plan. Enter the plan account and the beneficiary’s surname in the
benefits portal. Payroll verifies the destination before activating
the deduction. The confirmed amount appears on the statement of
earnings with the plan name and reduces the direct deposit amount.`);
  save('P-2026-0319', '2026-03-19',
`Confidential materials at customer sites
Site managers must provide a lockable drawer for paper copies of
customer plans. Sign each set out by its cover number. Before leaving
a meeting room, gather loose pages and erase any diagrams on the
whiteboard. Report a missing sheet to the host and to the Alder site
lead before signing out of the building for the day.`);
  save('P-2026-0401', '2026-04-01',
`Alder Cloud / Handbook administration
Each section carries its own revision date. When a section changes,
the custodian publishes a replacement in the staff library. Paper
copies in meeting rooms are refreshed at the next local inspection.
For a decision that depends on a prior edition, give Records the
section number and the date on which the decision was made.`);
  save('P-2026-0404', '2026-04-04',
`Employee interests • reporting accounts
List a newly opened personal brokerage account on the next monthly
return. Use the custodian’s full registered name and last four digits
of the account. A move between desks at the same custodian needs an
amendment only if the account number changes. The declaration receipt
confirms filing. Order approval is handled by a separate desk.`);
  save('P-2026-0409', '2026-04-09',
`Internal transfers / accrued leave
The receiving manager must honor approved leave when a move takes
effect between two scheduled payroll runs. The prior manager records
any hours taken before the effective date and sends the balance to
People Operations. Employees can view the updated figure on the first
Monday following the move. Retain both approvals until then.`);
  save('P-2026-0514', '2026-05-14',
`Alder Cloud • name changes in supplier records
For a merger, obtain the surviving entity’s signed instructions and
a copy of the registry entry before amending an open purchase order.
Accounts Payable will call the contact already on file to confirm
any change in remittance details. Keep the original supplier number
on received goods until the warehouse reconciliation is complete.`);
  save('P-2026-0602', '2026-06-02',
`Engineering education fund
A lead may sponsor one external course per engineer per half year.
The start date determines the period, even when the vendor collects
payment at registration. Attach the syllabus and the manager’s note
to the request. If a course is cancelled, apply the refund to the
same team code before requesting a place with another provider.`);
  update('P-2026-0702', 'manager-certification', 'roster-clarification', '2026-07-02',
`Quarterly certification • managers
Check reporting lines and outside appointments against the directory
on the first business day of the quarter. Staff on extended leave
can acknowledge changes on return. Document that arrangement on the
team roster. The compliance desk sends receipts individually and
reports the outstanding count to managers each Friday afternoon.`, '2026-07-08',
    'July clarification. For shared reports, the manager listed first in the directory signs the roster.');
  update('P-2026-0812', 'records-office', 'records-office-update', '2026-08-12',
`Archive hold procedure / Records Office
A preservation notice takes effect when delivered to the custodian.
Save the working copy as well as the signed version. Team changes do
not end the obligation. Ask for written instructions before moving
the collection to a successor’s account. A release names the matter
and covered dates and must be retained with the original notice.`, '2026-08-18',
    'Records Office update. Include the original notice number on requests for a duplicate release.');
  update('P-2026-0928', 'speaking-guidelines', 'communications-update', '2026-09-28',
`Alder • public speaking and panels
Send the session abstract, audience and sponsor list to Communications
before accepting a place on a panel. For a panel recorded for later
release, obtain approval for the recording separately. A host may use
the speaker’s public biography as supplied. Any change in the title
or announced subject calls for a second review of the invitation.`, '2026-10-02',
    'October update. Forward the final program to Communications once the organizer publishes it.');
  save('P-2026-1005', '2026-10-05',
`Finance desk • reporting currency
Enter lodging and rail charges in the currency on the receipt. If the
hotel converts the total on checkout, upload the original folio and
the card slip together. The processor will use the amount actually
billed. For a cash refund at the desk, have the clerk initial the
credit line on your copy before you leave the property.`);
  save('P-2026-1009', '2026-10-09',
`Year-end access reviews / Alder Cloud
The person who approves a room access list must be independent of
the person who prepared it. A delegate can review during a manager’s
absence if Facilities received the appointment in advance. Remove
former contractors from the roster and return expired badges in the
numbered envelope supplied with the quarterly access report.`);

  save('Q-2025-0421', '2025-04-21',
`Benefits mailbox • April enrollment questions
Can both parents request a dependent care receipt?
Yes. Ask the provider to list the child and service dates on each
copy. When you submit a claim, identify the parent whose benefit
account should pay it. We’ll return the second claim for the same
service dates to the sender with a copy of the first determination.`, 'archive-2025');
  save('Q-2025-0813', '2025-08-13',
`The lab is moving upstairs on Friday
Where should the loaners go? Bring them to the cart outside the
small classroom by four on Thursday. Sam will check the chargers and
take the cart up in the freight elevator. Keep the colored cable ties
on the power strips. They match the tape on the new benches and save
us a morning tracing which circuit serves each group of desks.`, 'archive-2025');
  save('Q-2025-1009', '2025-10-09',
`October benefits desk / prior-year circular
My statement still has my old department. Do I have to enroll again?

No. The directory updates before the plan administrator receives its
monthly file. Your existing elections carry over. Check the deduction
on the first pay stub issued next month and send the last two stubs
to the service desk if you see the same deduction twice.`, 'archive-2025');
  save('Q-2025-1205', '2025-12-05',
`Custody desk holiday bulletin
The branch counter closes at noon on December 24. A signed form left
in the lobby box after collection will be stamped the next working
day. For urgent requests, call the number on your statement while
the desk is open. Have the confirmation code ready. We can send a
duplicate election acknowledgment to either registered owner.`);
  save('Q-2026-0109', '2026-01-09',
`Payroll mailbag / split deposits
Why is the amount on my pay advice different from my bank alert?
The advice shows all destinations together at the bottom. A separate
line names each receiving institution. Savings plans can acknowledge
a deposit a day later than your bank. Compare the individual entries
before asking the payroll desk to trace a missing payment.`);
  save('Q-2026-0406', '2026-04-06',
`Quarter-close questions for managers
Can I post a list of people who still owe a certification in the team
channel? Please contact them individually. The roster can include
people who have an agreed extension or are waiting on a correction
from the plan administrator. If a name looks unfamiliar, send the
employee number to the directory desk for a reporting-line check.`);
  save('Q-2026-0410', '2026-04-10',
`From the tax clinic • Friday handout
A custodian sent me two copies of the same income statement. Do I
enter both? Look at the account suffix, recipient line and document
number first. Joint owners often get identical copies. Bring both
sheets to your appointment so the preparer can match the entries.
Set aside anything marked corrected with the sheet it replaces.`);
  save('Q-2026-0514', '2026-05-14',
`Linden client desk / corporate actions
What if the security name on my phone differs from the one on the
statement? The phone can keep a saved label after the register changes.
Open the position details and compare the security code with the
latest advice. You can rename a saved view yourself. For a difference
in the number of units, contact the custody team with the value date.`);
  save('Q-2026-0702', '2026-07-02',
`Reminder from the travel team
Several people asked about rail credits from last month’s delays.
Keep the ticket and the credit confirmation together. When the next
trip is booked through the desk, mention the credit before choosing
a fare. A personal travel wallet can hide it from the booking agent.
Reimbursement is based on the cash portion of the replacement ticket.`);
  save('Q-2026-0820', '2026-08-20',
`Family accounts • late pickup questions
If the train is delayed, call the front desk first. The classroom
phone moves outside with the afternoon group and we rarely hear it
over the music. Tell us who is coming and whether we should pack the
art folder. For a different adult, please give the full name as it
appears on the pickup card. We’ll meet them by the blue gate.`);
  save('Q-2026-1005', '2026-10-05',
`October help desk • entering an expense
The hotel sent me a second folio with a zero balance. Which copy do
I attach? We need the page with the room charges broken out by night
and the final payment line. If those appear on separate pages, send
both. The copy marked reservation is useful only when Accounting
needs to check an advance deposit against the final room charge.`);
  save('Q-2026-1012', '2026-10-12',
`Plan desk / open enrollment preview
Do I have to wait for the new benefit year to update an emergency
contact? You can change it any time. Check that the daytime number
still reaches the person listed. A contact change leaves your life
insurance beneficiaries as they were. Those instructions have their
own signature page and a separate confirmation in the portal.`);
  save('Q-2026-1016', '2026-10-16',
`Prairie document center • Friday service note
Some customers saw a second copy of their September notice after
we refreshed the inbox on Thursday evening. Both links open the
same monthly document. Your original download is still valid. If
you asked for a paper copy, allow five working days from the first
notice before contacting the branch about delivery.`);

  save('L-2025-0318', '2025-03-18',
`Linden Trust • Joint custody agreement / client copy
K. Sato and Y. Sato selected electronic delivery for income advices
and paper delivery for annual tax documents. A copy sent to either
registered address carries the same account reference. Changes to
the nominated receiving bank require signatures from both owners.
Return the enclosed page to Client Records for any future change.`, 'archive-2025');
  save('L-2025-0612', '2025-06-12',
`Helios Grid / meeting invitation
As a beneficial owner you may request a voting card through Linden.
The registrar will send attendance instructions once your holding
has been confirmed. Allow three working days if you need a paper
card. A guest can attend the engineering presentation after the vote
with a separate pass issued by the visitor desk in the main hall.`, 'archive-2025');
  save('L-2025-0916', '2025-09-16',
`Pacific Rail shareholder services
The September mailing contains the half-year report and a map of
the proposed depot expansion. A second copy of the map is available
in large print. Please quote the reference PR-918 when requesting
one. The order form at the back concerns printed reports only.
Custody account changes should still go to your broker directly.`, 'archive-2025');
  save('L-2025-1203', '2025-12-03',
`Plans desk acknowledgment / K. Sato
We received the instruction you left at the branch this morning.
A specialist will check the signatures against the joint account
mandate. Wait for the enrollment confirmation before treating a
new election as active. If we need another signature, we’ll send
the original form back in the stamped envelope you supplied.`);
  save('L-2025-1212', '2025-12-12',
`Year-end portfolio housekeeping
K, leave the foreign statements in the top drawer with the translated
cover letters. I’ve checked the spelling of both names on the annual
mailing list. The copy with my old apartment number is the spare.
We can take that one to the branch for shredding when we go in to
sign the kids’ papers. Please bring the blue folder home. — Y`);
  save('L-2026-0209', '2026-02-09',
`Linden Trust • distribution history request
Enclosed are the quarterly income advices you requested for the
previous calendar year. The last payment settled in January and is
listed under that value date in the transaction view. Search by the
period end to find the same advice in the income view. The printed
copies carry both dates for your preparer’s convenience.`);
  save('L-2026-0407', '2026-04-07',
`Account services / joint mandate
Prairie Bank has verified the account title supplied by both owners.
We have retained the current route for cash income. A change in the
name of a security has no bearing on the destination of cash paid
to the portfolio. Call the income desk if you are expecting funds
in another currency and need the original exchange advice.`);
  save('L-2026-0514', '2026-05-14',
`Reorganization desk • saved order forms
The account screen now displays the surviving issuer’s registered
name. Older forms retained in the client library show the description
in use when they were saved. Start a fresh form to see the current
description. Cost history stays with the original purchase lots.
Keep the corporate action letter with your acquisition records.`);
  save('L-2026-0629', '2026-06-29',
`Midyear check with Yuki
Pacific Rail still has my old address for the glossy reports. Asked
Linden to fix that before the next print run. Helios is all online
now. The three old wire slips in the green folder are for April.
Leave them together until the annual summary comes through. We might
need the time stamps again if the branch batches the receipts.`);
  save('L-2026-0717', '2026-07-17',
`Linden settlement confirmation • joint portfolio
Client cash instructions received July 17
Helios Grid $1,500 / Pacific Rail $1,500 / Northstar Telecom $1,500
Total posted USD 4,500. No residual cash on this instruction.

Execution details and any fractional interests appear on the lot
report. Please retain this page with the originating bank’s receipt
for the July transfer.`);
  save('L-2026-0904', '2026-09-04',
`Custody correspondence / transfer fees
We reviewed the two entries you marked on the June report. The
second line reverses the duplicate handling fee on the first line.
Both entries were made in the custody account on the same business
day. Your bank will have no corresponding credit. The corrected
cost report is available under the original June statement date.`);
  save('L-2026-1009', '2026-10-09',
`Linden client service • recurring plan administration
For a copy of your enrollment receipt, send the plans desk the
month you enrolled and the original security name. A replacement
shows the first effective date and any subsequent amendments.
Account owners who need to pause an election should call during
desk hours. The operator will issue a reference for the request.`);
  save('L-2026-1015', '2026-10-15',
`September quarter • preliminary income worksheet
Expected gross distribution USD 4,500.00
Paying agent confirmation outstanding at close of business.

The estimate covers cash income on foreign holdings. Local deductions
will appear on the settlement advice once the paying agent confirms
them. Individual security plan activity appears on a separate report.
Keep this sheet with the final advice if you query a difference.`);

  save('H-2025-0410', '2025-04-10',
`Things to bring to Jan on Saturday
Last year’s school receipt, both of our wage forms, the savings
interest page and the letter from the old mortgage company. Check
the dates on the two escrow statements. The old one ends in June
and the new one starts the following day. I put a yellow tab on
the envelope with the address correction. Yuki has the originals.`, 'archive-2025');
  save('H-2025-0510', '2025-05-10',
`Kitchen table numbers / summer
We have $480 left in the trip envelope after paying the cabin deposit.
Set aside $120 for gas and tolls and $90 for the boat. That leaves
$270 for groceries and the two restaurant nights. If we invite Sam
and Jules for dinner, let’s cook outside. Yuki can borrow the big
cooler from school if we bring it back before Monday morning.`, 'archive-2025');
  save('H-2025-0903', '2025-09-03',
`Willow Room family copy • autumn supplies
We’ve received Mina’s spare shirt and the signed permission slip.
The afternoon group will share brushes and aprons this year. Please
send an empty shoebox by Friday so we can make a drying rack for
each child. Yuki paid the supplies contribution at the welcome
table. The receipt is stapled to the inside cover of Mina’s folder.`, 'archive-2025');
  save('H-2026-0319', '2026-03-19',
`Leo / consultation notes
Dr. Morales wants the old panoramic image from our regular dentist
before the next visit. I signed a release at reception and put the
copy behind Leo’s insurance card. The estimate includes fitting and
adjustments. Ask for a separate line for replacement trays before
we sign anything. Yuki will check which visits the plan covers.`);
  save('H-2026-0408', '2026-04-08',
`Midwest Property • paid receipt
Unit contents, six months beginning April 8
Premium $820, collected in full from the joint account. We received
your updated inventory by post and returned the photographs in a
separate envelope. Please keep a copy away from the unit. The
association’s master policy number appears on the final page of
your evidence of insurance for the lender.`);
  save('H-2026-0820', '2026-08-20',
`Afternoon pickup swap
Mina’s class is using the garden gate again. Kenji takes Tuesday
and Thursday while I teach, I can cover the rest unless the lab
changes his Friday shift. Put Leo’s practice bag in the car the
night before. His violin can go in the school office after lunch.
Ana needs the new phone numbers on paper even though we entered
them online. — Yuki`);
  save('H-2026-1006', '2026-10-06',
`Education account / contribution acknowledgment
Alder Cloud payroll, October 6. We applied $250 to Mina’s plan and
$250 to Leo’s under the standing instructions on your employee
account. Each beneficiary’s year-to-date summary now includes this
contribution. If you change employers, request a new payroll form
before the last deduction to avoid missing a contribution period.`);
  save('H-2026-1012', '2026-10-12',
`Lakeview Court minutes • landscaping
The courtyard planting day moved to the last Saturday of the month.
Bring gloves and a bucket. The nursery is replacing the two failed
trees under warranty and the garden committee still has enough
mulch in storage. Volunteers can collect the shed key from reception
after breakfast. We’ll have the path clear before afternoon pickup.`);
};
