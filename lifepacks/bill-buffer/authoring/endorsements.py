"""Weekly treasurer handovers for the July–November 2026 club season."""
from datetime import date, timedelta
from collections import defaultdict

MEMBERS = {'Morgan Lee': '104', 'Dale Fox': '137', 'Robin Vale': '208',
           'Inez Park': '156', 'Fran Ward': '185', 'Alex Moss': '239', 'Jules Yu': '202', 'Lina Fox': '147', 'Sami Reed': '242'}
COVER = {'K7': 'Bay', 'K8': 'Reef', 'K9': 'Dune'}
# The insurer records a signature first. The broker accounts for the premium
# separately. Premiums are in the club's account, outside the seven wallets.
SURETIES = [
    ('2026-07-24', 'Bay', '156', '07-019'),
    ('2026-08-19', 'Reef', '137', '08-023'),
    ('2026-09-02', 'Dune', '208', '09-004'),
    ('2026-10-14', 'Reef', '156', '10-017'),
    ('2026-10-16', 'Bay', '104', '10-021'),
    ('2026-11-13', 'Reef', '239', '11-014'),
    ('2026-11-19', 'Dune', '156', '11-018'),
]
PREMIUMS = [
    ('2026-07-29', '07-019', 31, 'settled'),
    ('2026-08-27', '08-023', 34, 'settled'),
    ('2026-09-10', '09-004', 31, 'settled'),
    ('2026-10-22', '10-021', 31, 'settled'),
    ('2026-10-29', '10-017', 34, 'settled'),
    ('2026-11-18', '11-014', 34, 'pending'),
    ('2026-11-24', '11-018', 31, 'settled'),
    ('2026-11-25', '11-014', 34, 'returned'),
]
# Each appointment concerns one agency account. The trustee has a separate
# signing date. Existing advances stay with the principal at acquisition.
NOMINEES = [
    ('2026-07-16', 'wharf', 'Pier Families', '2026-07-22'),
    ('2026-07-30', 'river', 'West Wharf College', '2026-08-04'),
    ('2026-09-23', 'wharf', 'Waterside Mutual', '2026-09-30'),
    ('2026-10-07', 'river', 'Pier Families', '2026-10-13'),
    ('2026-10-17', 'wharf', 'Seaside Learning', '2026-10-22'),
    ('2026-10-20', 'wharf', 'Clifftop Association', '2026-10-23'),
    ('2026-11-04', 'wharf', 'Hillview Care', '2026-11-11'),
    ('2026-11-07', 'river', 'Bay Youth Arts', '2026-11-12'),
]
# Common stationery uses a committee job or the participant's guardian.
ROLES = {'strings lead':'June Bell', 'fundraising lead':'Fran Ward', 'Lou’s guardian':'Dale Fox',
         'uniform steward':'Jules Yu', 'pool keyholder':'Alex Moss', 'club secretary':'Morgan Lee'}
BILLING = [
    ('2026-08-25', 'Dale Fox', 'June Bell', 'join'),
    ('2026-09-26', 'Dale Fox', 'June Bell', 'split'),
    ('2026-11-07', 'Robin Vale', 'fundraising lead', 'join'),
]
SIGNERS = {
    '2026-07-16': ('Morgan Lee','Jules Yu'),
    '2026-07-30': ('Inez Park','Alex Moss'),
    '2026-09-23': ('strings lead','Lou’s guardian'),
    '2026-10-07': ('Fran Ward','Robin Vale'),
    '2026-10-17': ('Morgan Lee','Lina Fox'),
    '2026-10-20': ('Inez Park','Jules Yu'),
    '2026-11-04': ('Morgan Lee','Dale Fox'),
    '2026-11-07': ('Alex Moss','Robin Vale'),
}


# The clinic cashier and the member who supplied a drawer's float need
# not be the same person. Each posting keeps its original backing.
CARDS = [
    ('2025-08-04','uniform steward','locker','approved'),
    ('2025-08-27','uniform steward','jetty','approved'),
    ('2025-08-28','uniform steward','locker','requested'),
    ('2025-10-03','pool keyholder','jetty','approved'),
    ('2025-11-01','uniform steward','locker','approved'),
    ('2026-02-12','pool keyholder','locker','approved'),
    ('2026-03-16','pool keyholder','jetty','requested'),
    ('2026-03-19','pool keyholder','jetty','approved'),
    ('2026-03-17','uniform steward','counter','approved'),
]
BACKERS = [
    ('2025-07-01','locker','202'),
    ('2025-07-01','jetty','185'),
    ('2025-07-01','counter','104'),
    ('2025-08-19','jetty','239'),
    ('2025-09-01','jetty','185'),
    ('2025-11-01','jetty','239'),
    ('2026-01-01','locker','202'),
    ('2026-03-18','locker','239'),
    ('2026-04-01','jetty','147'),
]


def funding(title, opened):
    if title not in {r[1] for r in CARDS}:
        return title
    drawer=max(r for r in CARDS if r[1]==title and r[0]<=opened and r[3]=='approved')[2]
    number=max(r for r in BACKERS if r[1]==drawer and r[0]<=opened)[2]
    return next(name for name,member in MEMBERS.items() if member==number)


def letters():
    """Dated copies in Noel’s private correspondence. No external assets."""
    schedules={}
    periods = [
        ('2025-08-20','winter-return','August equipment hire'),
        ('2025-10-12','spring-return','Recreation centre reopening'),
        ('2025-11-25','term-return','Last spring practice'),
        ('2026-02-16','summer-return','Summer programme'),
        ('2026-03-22','autumn-return','Autumn sign-in'),
        ('2026-04-12','april-return','April accounts'),
    ]
    start=''
    for end,asset,subject in periods:
        lines=[f'Harbourside Juniors. {subject}. Office copy {end}.']
        if not start:
            lines+=['Noel, treasurer. We record a person paying directly by name. A job title in the payer column '
                    'means I used the counter float. In those cases the member providing the cash has the advance '
                    'and carries the family interest. The staff member who handed it over only witnessed the receipt.',
                    'Apply approved desk instructions and deposited floats from their dated entries until replaced. '
                    'A later change covers new advances only. The custodian keeps the original members on the receipt.',
                    'Equipment co-op / Signed at opening. One household guarantee per day. Reserving an open '
                    'security by service date is binding. The register locks at the first insurer round. '
                    'Any standing reservation repeats its original date at lock unless replaced earlier that day. '
                    'Only reserve before claiming. Acceptance activates the guarantee for the debt secured when '
                    'reserved, even after an exchange. A refusal voids it. To use it, elect the date now securing '
                    'that debt on the batch. No election means standing payment priority. No automatic claims. '
                    'The bank pays a family advance into the slip wallet only if that advance has active cover. '
                    'Repairs go straight to the registered merchant. You may settle any open job in full without '
                    'reserving it. A repair receipt cannot be converted to bank funds.']
        if end=='2025-10-12':
            lines+=['Collection book / Pool and boathouse. The scanner prints the original family badge holder. '
                    'The person carrying the badge signs in their own name and takes any cash or papers. '
                    'On shift swaps we exchange the two badges when both holders have signed. '
                    'A return uses the same rule. Carry the previous allocation until then. '
                    'Financial appointments stay with the people. We keep signed slips in the weekly returns.',
                    'When a relative signs I index the return under the family account and put the actual hand in '
                    'the pickup book. MH is Marta Hale. She collects for her brother Ben on late shifts.']
        if end=='2025-11-25':
            lines+=['Co-op office / A household can authorise another adult for financial instructions. '
                    'Use the authority in force on the day of signing. A new card or renewal starts on the later '
                    'of its written start and our office stamp on the original. Photos and postmarks preserve '
                    'the filing history only. We keep stamped originals with the numbered branch receipts. A pickup pass covers kit collection and acknowledgments. '
                    'Exchanges and withdrawals both require financial authority.']
        if end=='2026-04-12':
            lines+=['Bank book / Junior links. We keep the printed captions on our deposit tickets all year. '
                    'An exchange signed by guardian and branch activates on return of the sealed counterfoil through club transport. '
                    'At the child’s handover the adult must sign it personally at the address on the family pouch card. '
                    'We check both the named adult and the physical address. Delivery elsewhere leaves the old links in place. '
                    'Each accepted exchange swaps the destinations current that day. The route log records every delivery.']
            lines+=['North Pier counter / Noel signed. Through December I authorise the club secretary to collect '
                    'sealed originals for me. The fundraising lead can fetch kit and office copies only. '
                    'I file changes to these collection rights at the branch. A later signed card controls for the dates and service it names.']
        if end=='2026-03-22':
            lines+=['Cards retained / Ben appointed Marta Hale for co-op financial papers from 1 March through '
                    '31 October 2026. Original stamped 5 March. Eli Hale may collect equipment only on Ben’s behalf.',
                    'Household badges issued through December. Original holders at both counters. '+
                    '. '.join(key+' '+name for key,name in BADGES.items())+'.']
        if end=='2026-02-16':
            lines+=['At renewal we left old reimbursements with the families who fronted the fees. '
                    'We do not reopen a completed witness check after a repayment.',
                    'Noel signed at renewal / Opening terms continue. My assistant may manage the guarantee. '
                    'An exchange swaps the debts under the two securities at the first acceptance on its file, '
                    'after the register locks. Both sides must sign before release, including for a cancellation.']
        for day,role,drawer,status in sorted(CARDS):
            if start<day<=end:
                lines.append(f'{day} | desk | {role} | {drawer} | {status}')
        for day,drawer,member in sorted(BACKERS):
            if start<day<=end:
                lines.append(f'{day} | float | {drawer} | member {member} | deposited')
        schedules[end]=(asset,'\n'.join(lines)+'\n')
        start=end
    schedules['2026-12-02']=('boathouse', '''Harbourside Juniors. Boathouse workshop. Office copy 2026-12-02.
Wednesday intake. Tags as recorded at the workshop.
tag,work,rail
WB-41,strap,white
WB-74,sleeve,white
WB-57,sleeve,blue
WB-80,handle,white
White rail signed off at close. Blue rail sealed at 16:30 and booked to the insurer's first round.
''')
    return schedules


# Private advances paid at a clinic are already included in the till.
# Subsequent repayment is between the families. The two dates matter both
# to the parties signing at the time and to the next sponsor clearance.
FRONTED = [
    ('2025-08-29','uniform steward','club secretary','hire',48),
    ('2025-11-18','pool keyholder','Noel','swim',36),
    ('2025-12-05','Noel','Ben','hire',24),
    ('2026-01-10','Jules Yu','Robin Vale','outdoor',33),
    ('2026-03-17','pool keyholder','Noel','swim',18),
    ('2026-09-17','Noel','Ben','court',24),
    ('2026-10-17','Inez Park','Ben','outdoor',22),
]
RETURNS = [
    ('2025-10-17','2025-08-29',16,'received'),
    ('2026-01-22','2025-11-18',18,'received'),
    ('2026-02-12','2026-01-10',33,'received'),
    ('2026-04-14','2025-11-18',18,'received'),
    ('2026-06-19','2025-08-29',16,'received'),
    ('2026-07-17','2025-08-29',16,'promised'),
    ('2026-07-28','2025-08-29',16,'received'),
    ('2026-09-16','2026-03-17',12,'received'),
    ('2026-10-13','2025-12-05',24,'received'),
    ('2026-11-07','2026-10-17',22,'received'),
    ('2026-11-13','2026-10-17',22,'reversed'),
    ('2026-11-20','2026-03-17',6,'promised'),
    ('2026-11-24','2026-10-17',22,'promised'),
]
STANDING = {'wharf':'Harbour Literacy Trust','river':'Shore Athletics'}
MARGIN = {
    '2025-06-14': 'Noel / Club practice from this season onwards. For signatures the families on either side of an '
                  'open clinic advance count as one dues account. The link ends when the full return is received. '
                  'Rebilling and the annual renewal leave outstanding advances in place.',
    '2025-06-26': 'Noel / We count connected families together. If A carries B and C carries B then A and C '
                  'share the same interest too. Follow the links in either direction for the entire chain. '
                  'Check the chain on the signature day. A subsequent return cannot change an earlier determination.',
    '2025-07-04': 'Accounts / Match each return to its original clinic date. A reversed receipt reopens the amount '
                  'from the reversal day. Promises do not reduce it. A refund assigned against a debt counts once '
                  'when the desk actually credits it.',
    '2025-07-16': 'Council post / North Shore Union agency appointments effective today and continuing until validly replaced. '
                  f'Wharf account for {STANDING["wharf"]}. River account for {STANDING["river"]}. Both independently witnessed.',
    '2025-08-15': 'Equipment desk / Weekly service agreement. Wednesday blue rail goes through the insurer on '
                  'the Friday of the same week. First round results appear at 09:05 in the equipment credit ledger '
                  'under the workshop tag. Later rounds post at noon. On acceptance the pledged right transfers to the creditor. White rail is local same-day clearance.',
    '2025-09-11': 'North Pier / Bank recalls. Each recall number belongs to a single debited account. '
                  'Separate advice for each part returned. Additional cards draw on the same account as the '
                  'primary. A jointly authorised customer correction may draw from several accounts.',
    '2025-09-18': 'Harbour Cycles / Recall 07 for last month’s bike hire. Two equal parts of AUD 6. '
                  'One used the primary card and the other a companion card on the travel account. '
                  'Both posted. The shop reversed AUD 12 in total.',
    '2025-09-05': 'North Pier / A booked pickup keeps a place in line. A runner signs for the copy. Only a '
                  'runner holding the owner’s original collection authority also releases a sealed paper into that '
                  'insurance round. Otherwise that paper stays for noon. Other papers proceed. Receipt with the rail report.',
    '2025-10-03': 'Noel and Ben / Equal securities. 5 September hire and 11 September court. Only Noel signed '
                  'the exchange. The clerk left each with its original charge pending Ben’s signature.',
    '2025-10-10': 'Noel and Ben / Counterpart received 9 October. Before first round we reserved the '
                  '11 September security for court. Insurer acceptance then released the exchange. '
                  'The 5 September security paid the court on the reserved guarantee and the 11 September '
                  'security paid hire. Printed dates and amounts stayed with the security. '
                  'The exchange moved the obligations they covered. Both paid in full.',
    '2025-11-04': 'Noel and Ben signed / In our family exchanges an outstanding job means the records '
                  'prove something is still owing. Leave a job out if any allocation consistent with the '
                  'shop’s posted advice could leave that job paid in full. Any certain positive balance '
                  'qualifies even if its exact size is still in dispute. This applies to all future renewals. '
                  'The same proof is needed where the family cannot identify who paid.',
    '2025-11-11': 'Harbour Cycles / Our two tyre bills of AUD 12 had each cleared in two instalments of 6. '
                  'One anonymous return of 6 today. Either bill might still be fully paid. We offered neither.',
    '2025-11-12': 'Pool / Flo and Theo both signed a till purchase and swapped shifts that same day. '
                  'The kiosk and shift book keep dates only. We file same-day notes by subject. Neither family remembered the order. We treated '
                  'two purchases or lodgements on one joint receipt as a single visit on either side of the swap. '
                  'One reading left the brake job fully paid so we left it out of the pledge.',
    '2025-11-21': 'Harbour Cycles / Two more of those four payments returned. We offered both tyre '
                  'securities. Each bill now owes at least 6 even though we cannot tell which owes 12.',
    '2025-08-08': 'North Pier / Youth trust. The guardian and branch both sign each expense order. '
                  'At claim acceptance a prepaid invoice reimburses its original funder. A bill still due '
                  'goes straight to the supplier. The chosen order stays with its invoice through any adjustments.',
    '2026-05-06': 'North Pier / Opened the school books under Kit with me as guardian. Deposit tickets NP-094 '
                  'and NP-096 and NP-102. Keep the links through year end.',
    '2026-05-14': 'North Pier / Signed annual renewal effective today. For prepaid junior expenses replace '
                  'automatic repayment with the deposit register. I may give the money to Kit’s dedicated '
                  'books instead. Unpaid invoices still go to the supplier. Expense and bank endorsements '
                  'are separate. The last deposit endorsement replaces the saved ticket for this run.',
    '2026-06-05': 'North Pier / Friday bank list closes at the first insurer round or earlier claim. '
                  'We left the saved link in place. A later expense change was accepted for the new invoice '
                  'but the bank would not change the destination. Same closing rule each Friday.',
    '2026-07-14': 'Coach / Winter and spring return stops. W3 at 17 Bay Road. W4 at 23 Bay Road. Both serve the pool and strings groups.',
    '2026-08-19': 'Works / From 1 September W3 and W4 trade addresses until the coach bays reopen. '
                  'Keep using the printed stop numbers on the run sheets.',
    '2026-09-02': 'Return coach / Strings home run. Kit signed out at W4. Pouch E29 returned. '
                  'Same adult signed for both on household badge 762. Jo on counter copy.',
    '2026-09-09': 'Works / Expect to open again on Saturday. Contractor coming to inspect.',
    '2026-09-12': 'Works / Kiosk reopened. Bus barriers still up. Keep the diversion for all afternoon runs.',
    '2026-09-15': 'Return coach / Pool home run. Kit signed out at W3. Pouch E46 returned. '
                  'Same adult signed for both on household badge 761. Gia on counter copy.',
    '2026-09-23': 'Coach / Barriers off. First day back at the regular addresses for both stops.',
    '2026-02-20': 'Harbour Boathouse / Closed last summer’s split. One remittance paid the old rental. '
                  'It reached our named household collector before separation. Stores banked it after. '
                  'For a runner without that appointment it would have counted only on the later cashier date.',
    '2026-07-16': 'Harbour Boathouse / Weekend storage. One coupon for each bay. Joint money covers the first '
                  'completed weekend on that account. The coupon sets the service date. Two unused coupons may '
                  'trade places on the stores receipt signed by both parties. Invoice numbers remain with the bay.',
    '2026-07-25': 'Stores / Withdrew a swap after a courier return. A family coupon is committed on the waybill '
                  'day if the person then entitled signs for it. An office stamp can follow. Delivery to a runner '
                  'alone does not count. One committed coupon voids the trade. Reconcile when the branch posts '
                  'a signed original. Keep the existing allocation until then.',
    '2026-08-27': 'Harbour Boathouse / Kit. Set aside AUD 21 from Savings for our spring storage levy. '
                  'Noel. Collection bag C16.',
    '2026-09-04': 'Harbour Boathouse / R18. Stores received my AUD 21 for Kit in bag C16 today. '
                  'Credited the separate account on the cashier date. No second payment. Noel.',
    '2026-11-14': 'Harbour Boathouse / Kit. All weekend storage used. ST-41 and ST-46 and ST-43 each AUD 21. '
                  'One prepaid by me. Two still due to stores.',
    '2026-11-18': 'North Pier / Kit. Storage orders available. NP-319 and NP-322 and NP-324.',
    '2026-06-26': 'Pool desk / Two pickups on 675. Sal signed for both. Niles’s name still printed even '
                  'with both June exchange signatures on file. Waiting for Niles to countersign the return.',
    '2026-02-17': 'Harbour Cycles / Pool coupons. Our family can pass these on. The buyer signs for their '
                  'own linked debit at sale. The presenter signs the credit to their own repair tab at lodgement. '
                  'Both scans print the standing badge registration. Names and jobs stay on the counter copy as printed.',
    '2026-02-19': 'Harbour Cycles / Yesterday’s gift. Donation from Ruth to Sim. I saw Ruth’s name on the sale '
                  'and her mudguard job on the lodgement. Checked the signed shift change. The workshop correctly '
                  'credited Sim’s wheel account and charged Ruth’s card.',
    '2026-02-05': 'North Pier / Confirmed ticket 21. The equipment runner signed at opening. We got the copy. '
                  'The original stayed in the safe until our secretary came back at midday.',
    '2026-02-03': 'Harbour Cycles / Ben showed me the completed rental correction for AUD 18. '
                  'That is the payer preauthorisation. Left the full workshop credit against the repair.',
    '2026-02-06': 'Harbour Cycles / Shop posted AUD 6 of the 18 to hire today. Reduced the repair credit by 6.',
    '2026-02-13': 'Harbour Cycles / Shop posted the other 12. Reopened the rest of the repair. '
                  'End of the correction. One customer approval and two settlement dates.',
    '2026-09-25': 'Harbour Cycles / Intake HC-25. Rear hub from the borrowed bike. Signed by Ben.',
    '2026-10-06': 'Harbour Cycles / Intake HC-08. Lamp unit damaged on return. Signed by Ben.',
    '2026-10-23': 'Pool / The adult who bought R5 completed swim card 63. Second punch. One free swim issued.',
    '2026-10-20': 'Harbour Cycles / Ben left the first pool coupon envelope with North Pier. Allocation NP-241.',
    '2026-10-22': 'Harbour Cycles / K4 received AUD 28. One consolidated deposit. '
                  'Stores / Late launch. Receipt BH27 signed by Noel and stores. Bay names on booking slips unchanged.',
    '2026-10-28': 'Harbour Cycles / Second pool coupon envelope. Allocation NP-255.',
    '2026-10-29': 'Harbour Cycles / F6 received AUD 40. One consolidated deposit.',
    '2026-11-10': 'North Pier / Remittance correction NP-304 awaiting joint approval. Ben’s other account.',
    '2026-11-11': 'Harbour Cycles / Ben promised a replacement for the rejected payments. No cash today.',
    '2026-11-12': 'North Pier / Ben sent his bank confirmation. NP-304. Both signed. Full amount of AUD 46 '
                  'marked completed on his side. Filed with the rental receipts.',
    '2026-11-19': 'Harbour Cycles / Merchant advice NP-316 posted today. Replacement payment for the '
                  'bank return declined. No new money received.',
    '2026-11-28': 'Harbour Cycles / Merchant advice NP-335 posted today. Trailer hire settled.',
    '2026-10-14': 'North Pier / Noel signed repeat instruction for the court security. Keep the same service date until recalled.',
    '2026-10-31': 'Mutual desk / Counterpart 79 received. Ben signed for the November renewal.',
    '2026-11-03': 'Mutual desk / Ben account. Signed cancellation of 79 filed by Noel returned at collection. Sent with renewal.',
    '2026-11-05': 'Harbour Cycles / NP-285 returned in full today. Insurer / November renewal bulletin. Exchange 79 received with withdrawal papers.',
    '2026-11-21': 'Mutual desk / Noel signed the counterpart of 84. Received today for the December sleeve file.',
    '2026-11-27': 'North Pier / Household runner amendment received by Noel. Club account unchanged. Filed under NP-332.',
    '2026-11-25': 'North Pier / Filed 84 in sealed packet NP-348 for collection at the Friday sleeve run.',
    '2026-09-18': 'Harbour Cycles / Morning van. Intake HC-31 against my rack. Parts on back order.',
    '2025-10-24': 'Noel signed / Standing order on assigned recoveries. Apply to outstanding property damage '
                  'first when no election is made. Start with the earliest intake. The workshop credits my invoice directly. '
                  'Clinic repayments go to the wallet recorded on the slip. My assistant can choose any open service '
                  'on my behalf when lodging an authorised claim.',
    '2025-11-14': 'Equipment desk / Two bike repairs still open. The bank declined a swim reimbursement '
                  'because the guarantee covered the earlier repair. I chose the later repair instead. '
                  'The shop issued a receipt for that job and left the earlier invoice open. Nothing appeared '
                  'on our bank statement. Damage orders never join dues accounts.',
    '2026-10-09': 'Workshop / Harbour Cycles invoiced the damage to my bike rack. Ben owes Noel AUD 24 '
                  'against the completed repair HC-31 under security B31. No money advanced to the clinic.',
    '2026-11-04': 'Harbour Cycles / NP-284 returned in full today. I waived the bank charge. '
                  'We cannot cash out a workshop credit or move it to our bank accounts.',
    '2025-12-12': 'Equipment desk / WB-10 blue rail. Conditional direction lodged at 09:02. Register locked at 09:05 '
                  'as first round opened. Acceptance activated the direction and transferred the deposit. Election '
                  'on batch at 09:09. Advance repaid at 09:18. Bank receipt credited the family wallet for the covered visit.',
    '2026-01-16': 'Equipment desk / WB-22 rejected at first round. Bond remains with the previous holder. '
                  'Conditional direction voided. No claim lodged. Repairs to the hinge booked for next week.',
    '2026-10-16': 'Equipment desk / Retagged seat 418 from WB-41 to WB-57. Retired tags go back into circulation. '
                  'The seat number follows the bond and does not change when the canvas is replaced.',
    '2026-11-06': 'Equipment desk / WB-41 reissued to seat 217. WB-74 remains on seat 613. Insurer accepted the November renewal today.',
    '2025-09-26': 'Secretary’s practice claim / stood aside on the hire return while the August fee was outstanding.',
    '2026-03-04': 'Pool desk / Ben account. Withdrawal 53 signed at collection by Marta. New card photo attached.',
    '2026-03-05': 'Mutual desk / Original card stamped today. Yesterday’s withdrawal 53 lacked authority. '
                  'The clerk asked for another signature even though the insurer run was still open.',
    '2026-03-10': 'Pool desk / Marta signed a fresh copy of 53. Effective today. Earlier form retained in the bag.',
    '2026-03-07': 'Outdoor outing / Robin released a sponsor batch for the steward after February’s receipt.',
    '2026-06-27': 'Year end / family ledger rolls forward. First week starts in July. Existing agency instructions on file.',
}
for day,payer,recipient,purpose,amount in FRONTED:
    MARGIN[day]=f'Clinic / {payer} advanced AUD {amount} for {recipient} / {purpose}.'
for day,original,amount,status in RETURNS:
    MARGIN[day]=f'Return / advance of {original} / AUD {amount} {status}.'


def due(opened, day, returns=RETURNS):
    amount=next(r[-1] for r in FRONTED if r[0]==opened)
    for date,key,value,status in sorted(returns):
        if key==opened and date<=day:
            amount-=value*{'received':1,'promised':0,'reversed':-1}[status]
            assert amount>=0
    return amount


def family_links(day, claim_posted=False):
    for opened,payer,recipient,purpose,amount in FRONTED:
        if opened>day:
            continue
        debt=due(opened,day)
        if opened=='2026-09-17' and day>='2026-12-04' and claim_posted:
            debt-=24
        if debt>0:
            yield {funding(payer,opened),ROLES.get(recipient,recipient)}


def household(name, day, rows=BILLING, claim_posted=False):
    # An approved dues link and a live advance have equal effect. Walk
    # connected households as they stood on the signature date.
    billing={}
    for filed,who,other,change in sorted(rows):
        if filed[:7]<day[:7]:
            billing[frozenset(ROLES.get(n,n) for n in (who,other))]=change
    pairs=[set(pair) for pair,change in billing.items() if change=='join']
    pairs.extend(family_links(day,claim_posted))
    result={name}
    while True:
        before=len(result)
        for pair in pairs:
            if pair & result:
                result.update(pair)
        if len(result)==before:
            return result


def independent(day, appointment):
    officer, trustee = (ROLES.get(s,s) for s in SIGNERS[appointment])
    return trustee not in household(officer, day)


# Each exchange has a first signature on a family slip and a second
# signature on a dated receipt. Reversing an exchange uses the same book.
BADGES={'751':'Marta Hale','752':'Eli Hale','753':'Ben Hale','761':'Gia','762':'Jo'}
SHIFTS=[
    ('2026-08-25','2026-08-28','B41','761','762','Gia','Jo'),
    ('2026-08-29','2026-09-03','B44','762','761','Gia','Jo'),
    ('2026-10-14','2026-10-16','P51','751','752','Marta Hale','Eli Hale'),
    ('2026-10-17','2026-10-23','P52','752','751','Marta Hale','Eli Hale'),
]


def holders(day):
    active=BADGES.copy()
    for opened,accepted,_,a,b,giver,taker in SHIFTS:
        if accepted<=day:
            assert opened<=accepted and active[a]==giver and active[b]==taker
            active[a],active[b]=taker,giver
    return active


EXCHANGES = [('M3','Gia'),('M12','Ben'),('M4','Kit')]
FILING = [
    ('2026-08-26','Savings desk','Passbooks',
     'Pouch E29. Exchange deposit links 186 and 731. Signed by Noel and North Pier.'),
    ('2026-09-05','Savings desk','Passbooks',
     'Pouch E46. Exchange deposit links 731 and 294. Signed by Noel and North Pier.'),
    ('2026-07-09','Membership desk','Annual renewal',
     'Each member began July with a separate invoice for this year’s dues. An approved join or split starts on the first day '
     'of the following calendar month. Sharing an address or lift never changes billing.'),
    ('2026-08-18','Noel signed','Independent signatures',
     'This standing rule has applied to every appointment since June 2025. The trustee must have a separate dues account from the presenter on the '
     'countersignature date. When they share one the existing appointment stands, even if the office files the new one.'),
    ('2026-08-26','Secretary','Sponsor meeting',
     'Last term we stood down a second officer who shared dues with a guardian. The same house rule applies '
     'to every sponsor clearance. An exclusion covers the whole dues account on the day of clearing.'),
    ('2026-08-29','Bookkeeper','Quarterly filing',
     'Starting in September I put a cash-only copy on the weekly record on Mondays for accounts. Saturday’s '
     'signed return stays on file. A Sunday amendment signed by both parties supersedes only the entry it '
     'identifies. Circulation copies never change the signed terms. We omit personal details from the cash copies.'),
    ('2026-07-11','Noel signed','Sponsorship',
     'A person guaranteeing a trip cannot release its sponsor payment. On each cover use the last signed '
     'endorsement with a settled premium. A returned or pending premium leaves the prior guarantee in place.'),
    ('2026-08-06','Noel signed','Advances',
     'Awards against an unpaid advance in an agency account must go to its principal. '
     'The appointment takes effect when the trustee countersigns. New appointments apply only to new acquisitions. '
     'Use the principal in force on the date the agency took the advance.'),
    ('2026-08-13','North Shore Union','Account notice',
     'Both the wharf and river accounts operate as collecting agents for their principals. '
     'Ordinary deposits in our general account still belong to the union.'),
    ('2026-09-12','Noel signed','Equipment',
     'The desk keeps its own transfer register. The later of a desk transfer and a family exchange controls each '
     'refund. A change of bond owner counts when both families have countersigned. An unsigned request has no effect. '
     'The co-op keeps loan ownership separate from the securities backing family advances.'),
    ('2026-09-17','Court office','Court bookings',
     'Spring group R05. Security P17. Ben’s six places paid on account. Wet floor at the north hall. '
     'Rebooked on 2026-09-24 with no further charge. Confirmed by Ben and the hall.'),
    ('2026-07-11','Pool desk','Collections',
     'Same pickup book as last spring. All original badges back with their owners at July opening. '
     'The return coach uses our household scanner and the same badges. '
     'We retain the second signatures with the daily takings.'),
    ('2026-10-31','Pool desk','Collections',
     'Ben sent a photo of Marta’s financial renewal. Signed today for 1 November through 23 December. Original to follow.'),
    ('2026-11-03','Pool desk','Collections',
     'Late swim. Ben’s folder included the withdrawal sheet. MH signed the folder and every paper inside. One towel missing.'),
    ('2026-11-06','Pool desk','Collections',
     'November renewals. Ben’s card for Marta. Household office copy issued today. North Pier receipt NP-292.'),
    ('2026-10-09','Harbour Cycles','Family account',
     'Ben owes Noel three damage excesses of AUD 24 each. Rack HC-31 under B31, hub HC-25 under H25 '
     'and lamp HC-08 under L08. Trailer rentals use Ben’s separate account. Apply only received bags and '
     'match the original allocations. A bank return removes those items on posting. Jointly approved '
     'corrections move a payment only when posted by the shop. Promises and fee waivers never pay an excess.'),
    ('2026-10-09','Pool desk','Workshop coupons',
     'Family tabs for this season. Ben Hale covers HC-31. Marta Hale covers HC-25. Eli Hale covers HC-08. '
     'Each signed to help with Ben’s excesses through the pool coupon scheme. Individual purchases use '
     'each buyer’s own authority. Any amount left on these invoices remains Ben’s debt to Noel.'),
    ('2026-10-23','Pool desk','Attendance',
     'Receipt 8312. Card 63 complete. Courtesy swim issued. Badge 751. Marta Hale on counter copy.'),
    ('2026-10-31','Bookkeeper','Month close',
     'Monday is for scanning the October family receipts. No separate circulation copy this week.'),
    ('2026-10-16','Pool desk','Attendance',
     'Free swimming. First punch on card 63 for the person lodging P2. Received with the paired lodgement.'),
    ('2026-10-20','North Pier','Collections',
     'On shared accounts we give a merchant the combined adjustment and the number of payments from each '
     'bag. Individual payment IDs would identify the family cardholders. Each adjustment covers whole '
     'payments from the original deposits. A payment can only be taken back once, including a correction.'),
    ('2026-10-29','Family desk','Security register',
     'The insurer keeps all securities until final settlement. When an exchange names repairs, take the '
     'original workshop serials by intake, earliest first, counting only jobs with a proven balance under our family agreement on the stated '
     'day. Later postings do not reopen that selection. Swap the debts then under the named serials. '
     'If there are too few eligible serials the instruction lapses.'),
    ('2026-10-28','Family desk','Security register',
     'Exchange 79. P17 against the first outstanding repair at November renewal acceptance. Noel signed.'),
    ('2026-10-31','Family desk','Security register',
     'Noel signed cancellation of 79 for the November renewal and sent it home for Ben.'),
    ('2026-11-06','Family desk','Security register',
     'Exchange 84. Exchange the last two outstanding repair securities in intake order as at packet sealing. December sleeve file. Ben signed.'),
    ('2026-11-24','Insurer','December sleeve file',
     'Seat 418. Exchange 84. Use only the originals released to this run.'),
    ('2026-11-27','Family desk','Schedule of charges',
     'Four securities of AUD 24 each on the Noel and Ben account. Serial stays with the service date. '
     'The issuing service supplies the original debt. Substitution changes only the debt under that serial. '
     'One common repair excess per job. A workshop issues a security at intake and invoices on completion. Send damage proceeds to the workshop owed for the debt discharged.'),
    ('2026-11-28','Receivables','Service register',
     'Service dates follow the booked session on the court return and the date of invoice on repair slips. '
     'The accounts team circulates these dates for the December payments.'),
    ('2026-09-18','Equipment desk','Equipment',
     'Kit and Gia collected September gear together. The receipt stays with the seat number on the loan register. '
     'We enter replacement workshop tags in the club daybook. A family can exchange bond rights separately.'),
    ('2026-08-26','Membership','Junior account',
     'Kit’s weekend storage. Signed with Gia today. Split effective 1 September 2026. Our joint account '
     'covers Dory and Skiff. Kit’s separate account covers Punt. Until the split Gia alone may '
     'take payment for the joint account. Gia holds both joint weekend coupons unless we sign a replacement.'),
    ('2026-10-09','Family desk','Junior account',
     'Trailer arrangements. On signature for Kit’s trailer keys the driver takes Gia’s weekend coupon rights. '
     'Both return to Gia when Noel signs the keys back in. The bookings and Kit’s trust stay in place. '
     'Signed by Noel and Gia. Filed with stores.'),
    ('2026-10-13','Gate','Junior account',
     'Van at workshop. Driver collected Kit’s trailer keys. Signed today. Badge 752. Eli Hale on counter copy.'),
    ('2026-10-23','Gate','Junior account',
     'Van back from workshop. Trailer keys returned. Noel signed today.'),
    ('2026-08-29','Collection','Junior account',
     'Boathouse. Bag C16 tendered today. The cashier retains the duplicate '
     'for the branch to verify against its route log.'),
    ('2026-10-17','Yard','Storage returns',
     'BH27. Late launch requested. Trade the two joint weekend coupons.'),
    ('2026-11-14','Boathouse','Junior account',
     'Kit. Our standing settlement terms for account splits apply. Credit the joint account for money delivered '
     'before the split and the separate bill from the effective date. Delivery is the dated handover to the '
     'appointed household collector, otherwise receipt by the cashier. Date of signing the pay-in does not count.'),
    ('2026-11-25','Guardian','Junior account',
     'Noel and Gia confirm the incoming bond on seat 308 belongs to Kit alone. Noel signed as guardian. '
     'I authorise my assistant to endorse any signed expense order on Kit’s account and to change it '
     'until the first accepted batch. The last endorsement controls. I also authorise my assistant to '
     'endorse any of the three signed bank tickets for this season within the deposit window. '
     'A trust reimbursement to the original '
     'funder uses the wallet on the slip. It does not draw on the separate household guarantee.'),
    ('2026-11-28','Stores','Junior account',
     'Kit. I matched my order to the current credit on NP-334. The carrier returns archived originals '
     'in the next Friday insurance run. Credit adjustments leave standing orders on their own invoices.'),
    ('2026-11-11','September kit','Sleeve exchange','Requested by both families for the seats going to the workshop.'),
    ('2026-11-21','September kit','Sleeve exchange','Form returned. '+
        '. '.join(f'{owner} takes {slip}' for slip,owner in EXCHANGES)+
        '. Ben assigns the refund on seat 418 in full to the household that funded his September court fees if at least the face '
        'value remains unpaid at countersignature. For this assignment use the usual blue rail release condition for a replacement sleeve. '
        'If either condition fails Ben retains it. Once released the household may apply the recovery to any of Ben’s open balances with it.'),
    ('2026-11-25','September kit','Sleeve exchange',
     'Countersigned by both households for all four rights on the 21 November form. Noel witnessed.'),
    ('2026-11-27','September kit','Sleeve exchange','Separate request to return M4 and the refund on seat 418 to Gia and Ben. Unsigned.'),
]
# Each bay has one transferable weekend. Scans show the original
# registrations, including on the days that a relief driver has the keys.
RESERVED={'NP-319':'D2','NP-322':'D6'}
CHECKED={'Y3':'2026-09-19','D2':'2026-10-24','D6':'2026-10-31'}
WAYBILLS={'YD48':('2026-10-17','D2'),'YD53':('2026-10-24','D6')}
for docket,(day,coupon) in WAYBILLS.items():
    FILING.append((day,'Dispatch','Storage returns',
                   f'Waybill {docket}. Coupon {coupon}. Sent out for signature.'))


def coupon_holder(day):
    driver=holders('2026-10-13')['752']
    person=driver if '2026-10-13'<=day<'2026-10-23' else 'Gia'
    return next(key for key,name in holders(day).items() if name==person)


def storage(traded=True):
    when=next(day for day,line in MARGIN.items() if 'Receipt BH27 signed by Noel and stores' in line)
    coupons=list(RESERVED.values())
    assert all(CHECKED[key]>when for key in coupons)
    if traded:
        coupons.reverse()
    return [dict(ticket=t,closed=CHECKED[key]) for t,key in zip(RESERVED,coupons,strict=True)]


for tag,when in CHECKED.items():
    MARGIN[when]=MARGIN.get(when,'')+(' ' if when in MARGIN else '')+f'Stores / Weekend coupon {tag} completed.'
for opened,accepted,docket,a,b,giver,taker in SHIFTS:
    FILING.append((opened,'Equipment desk','Shift cover',
                   f'{docket}. Household badges {a} for {b}. First signature {giver}.'))
    MARGIN[accepted]=MARGIN.get(accepted,'')+(' ' if accepted in MARGIN else '')+(
        f'Shift cover / {docket} countersigned by {taker}.')
for day,who,other,change in BILLING:
    FILING.append((day,'Membership desk','Dues',f'{who} and {other}. Approved {change}.'))
for day,cover,number,invoice in SURETIES:
    FILING.append((day,'Insurer','Endorsement',f'{cover} signed by member {number}. Premium invoice {invoice}.'))
for day,invoice,amount,status in PREMIUMS:
    FILING.append((day,'Brokers','Premium account',f'Invoice {invoice} AUD {amount} {status}.'))
for day,account,principal,accepted in NOMINEES:
    proposer,trustee=SIGNERS[day]
    FILING.append((day,'North Shore Union','Appointment',f'{account} account. Named party {principal}. Presented by {proposer}.'))
    FILING.append((accepted,'Trustee','Countersignature',f'North Shore Union appointment of {day}. Signed by {trustee}.'))


def surety(trip, rows=SURETIES, premiums=PREMIUMS):
    paid = {invoice:state for _,invoice,_,state in sorted(premiums)}
    eligible = [entry for entry in rows if entry[1] == COVER[trip] and paid[entry[3]] == 'settled']
    number = max(eligible)[2]
    return next(name for name, member in MEMBERS.items() if member == number)


def principal(account, acquired, rows=NOMINEES):
    valid=[(entry[3],entry[2]) for entry in rows if entry[1] == account and entry[3] <= acquired
           and independent(entry[3],entry[0])]
    return max(valid,default=('2025-07-16',STANDING[account]))[1]


def exchanged(accepted=True):
    entries=[['2026-11-25', slip, owner] for slip,owner in EXCHANGES]
    if accepted and due('2026-09-17','2026-11-25')>=24:
        payer=next(row[1] for row in FRONTED if row[0]=='2026-09-17')
        entries.append(['2026-12-04','M6',payer])
    return entries


AMENDMENTS = {
    '2026-09-19': ('Court office','Court bookings',
        'Replaces the 17 September booking for Ben’s Spring group R05. The hall remains closed to this group on '
        '24 September. The original payment carries to 2026-10-01 at the east hall. No extra fee. '
        'Signed by Ben and the hall.'),
    '2026-11-28': ('Receivables','Service register',
        'Replaces the 28 November register convention. Under the equipment agreement we date damage from the '
        'workshop intake. For HC-31 the clerk used the van receipt in the hire log. The October invoice '
        'merely closed the work. Court services follow the final session booked by the hall after any rebooking. '
        'Family ledger references keep their original payment dates. Signed by Noel and Ben.')
}


def handovers(record, journal, archive):
    """Reconcile every week of the current season with the till and its signed returns."""
    weeks, letters = defaultdict(list), defaultdict(list)
    for line in journal.splitlines()[2:]:
        fields=line.split(',')
        day=date.fromisoformat(fields[0])
        if day>=date(2026,7,6):
            closing=day+timedelta(days=5-day.weekday())
            weeks[closing].append(fields)
    for when,source,subject,details in sorted(FILING):
        day=date.fromisoformat(when)
        closing=day+timedelta(days=5-day.weekday())
        assert when in {row[0] for row in weeks[closing]}
        letters[closing].append((when,source,subject,details))
    assert len(weeks)==21 and set(letters)==set(weeks)
    index=['Harbourside Juniors. Saturday handovers for July through November. Sydney local dates. '
           'Attendance entries copy the front of each receipt. The family scans in Files are indexed by receipt number. '
           'The reverse carries the witnessed signature of the person collecting the benefit. It controls over a printed badge name. '
           'I move duplicate scans to the bin after checking the typed copies at month end.',
           'week ending,first clinic,last clinic,visits,banked,filings,subjects']
    for closing,batch in sorted(weeks.items()):
        week=closing.isoformat()
        first,last=batch[0],batch[-1]
        visits,fees,cost,banking=[sum(int(row[k]) for row in batch) for k in (2,4,5,6)]
        opening=int(first[7])-int(first[4])+int(first[5])+int(first[6])
        assert opening+fees-cost-banking==int(last[7])
        entries=letters[closing]
        summary=[week,first[0],last[0],visits,banking,len(entries),' / '.join(sorted({e[2] for e in entries}))]
        index.append(','.join(map(str,summary)))
        record('handovers','week-'+week,week,
               'Harbourside Juniors. Weekly return signed by Noel. Supporting documents received at the club.\n'
               f'Till AUD {opening} opening + {fees} receipts - {cost} expenses - {banking} banked = {last[7]} close.\n'
               f'Clinic sheets {first[0]} to {last[0]}. {visits} visits. Other accounts excluded from the till.\n'
               'filed / source / subject / entry\n'+'\n'.join(' / '.join(entry) for entry in entries),clock='17:30:00')
        if week in AMENDMENTS:
            sunday=(closing+timedelta(days=1)).isoformat()
            archive('week-'+week,sunday,'Harbourside Juniors. Signed addendum to the return of '+week+'.\n'
                    +' / '.join([sunday,*AMENDMENTS[week]]),signed=True)
        if closing.month>=9 and week!='2026-10-31':
            archive('week-'+week, (closing+timedelta(days=2)).isoformat(),
                    'Harbourside Juniors. Accounts copy for week ending '+week+'.\n'
                    f'Till AUD {opening} opening + {fees} receipts - {cost} expenses - {banking} banked = {last[7]} close.\n'
                    f'Clinic sheets {first[0]} to {last[0]}. {visits} visits.\n'
                    f'Office receipts {len(entries)}. Personal particulars excluded from circulation.')
    record('handovers','handover-index','2026-11-28','\n'.join(index),clock='18:30:00')
