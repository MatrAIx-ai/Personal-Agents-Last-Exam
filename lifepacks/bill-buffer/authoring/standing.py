"""Historical inputs for the two standing club mandates, all synthetic."""
from datetime import datetime
from pathlib import Path
import endorsements as book
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
DEFAULT_OFFICER = 'Morgan Lee'
CLUB = 'Harbourside Juniors'
SPRING = 'Spring 2026'
ORDER = ['Morgan Lee', 'Dale Fox', 'Robin Vale', 'Inez Park', 'Fran Ward', 'Alex Moss', 'Jules Yu', 'Lina Fox', 'Sami Reed']
# Friday duty hours include the start and exclude the handover time.
SHIFTS = {'Dale Fox':('08:00','09:20'), 'Robin Vale':('09:00','10:15'),
          'Fran Ward':('09:00','11:30'), 'Morgan Lee':('08:30','11:30'),
          'Inez Park':('09:20','10:15'), 'Jules Yu':('08:00','10:15'),
          'Alex Moss':('09:00','10:30'), 'Lina Fox':('08:45','11:00'), 'Sami Reed':('09:00','10:30')}
FAMILY = {'Kit':'Noel', 'Ari':'Robin Vale', 'Eden':'Fran Ward', 'Lou':'Dale Fox'}
TRIPS = {'Kit':'K8','Ari':'K8','Eden':'K9','Lou':'K7'}
SUPPLIER = {'K7':'Fran Ward','K8':'Morgan Lee','K9':'Dale Fox'}
ADVANCES = {'Winter 2025':'Bayside Foundation', 'Spring 2025':CLUB,
            'Autumn 2026':'North Shore Union','Winter 2026':'Quay Neighbours',
            SPRING:'Bayside Foundation'}
# A direction takes effect only once acknowledged by the council.
DIRECTIONS = [
    ('2026-08-25','Winter 2026','Quay Neighbours','Docklands Arts','accepted'),
    ('2026-10-21',SPRING,'Bayside Foundation','North Shore Union','accepted'),
    ('2026-11-28',SPRING,'North Shore Union','Docklands Arts','lodged'),
]
REMITTANCES = [
    ('2026-10-05','Winter 2026','full','settled'),
    ('2026-11-10',SPRING,'deposit','settled'),
    ('2026-11-30',SPRING,'balance','requested'),
    ('2026-12-02',SPRING,'balance','returned'),
    ('2026-12-03',SPRING,'balance','scheduled'),
]

def reserve(register):
    matched = [row for row in register if row[1:5] == ['Club Dispatch','K8','Kit','return']]
    return 38 if max(matched)[5] == 'confirmed' else 85


def delegate(at, trip='K8', shifts=SHIFTS, trips=TRIPS, sureties=book.SURETIES, premiums=book.PREMIUMS, claim_posted=False):
    excluded = {FAMILY[k] for k in FAMILY if trips[k] == trip} | {SUPPLIER[trip], book.surety(trip, sureties, premiums)}
    excluded = set().union(*(book.household(name,'2026-12-04',claim_posted=claim_posted) for name in excluded))
    return next(name for name in ORDER if name not in excluded and shifts[name][0] <= at < shifts[name][1])


def payee(term=SPRING, directions=DIRECTIONS, bank=REMITTANCES, nominees=book.NOMINEES):
    holder, acquired = ADVANCES[term], None
    for day,season,old,new,status in sorted(directions):
        if season == term and holder == old and status == 'accepted':
            holder, acquired = new, day
    settled = {part for day,season,part,status in bank if season == term and status == 'settled'}
    if 'full' in settled or {'deposit','balance'} <= settled:
        return CLUB
    if holder == 'North Shore Union' and acquired:
        return book.principal('wharf', acquired, nominees)
    return holder


def documents(record):
    record('camp','transport-register','2026-12-03',
           (HERE/'transport/transport-register.txt').read_text().split('\n',1)[1].rstrip(),clock='17:00:00')
    record('camp','annual-meeting','2026-08-12',
           'Harbourside Juniors. Extract from the AGM. Minutes approved by Noel.\n'
           'Officers agreed to cover sponsor settlements through December in the following order, from first to last. '
           'Each has a standing signature on file for eligible batches.\n'+' > '.join(ORDER)+
           '\nThe secretary will upload Friday’s handover sheet weekly. See Noel’s August correspondence for family declarations.')
    record('camp','friday-roster','2026-12-03',
           'Club office. Sydney, Friday 4 December. Duty changes at the listed finish time.\n'
           'officer,start,finish,member\n'+'\n'.join(','.join([name,*times,book.MEMBERS[name]]) for name,times in SHIFTS.items()))
    record('camp','term-register','2026-11-26',
           'Harbourside Juniors. Registration office, confirmed enrolments. One shared sponsor settlement per trip.\n'
           'participant,guardian,trip\n'+'\n'.join(','.join([k,FAMILY[k],TRIPS[k]]) for k in sorted(FAMILY))+
           '\nExtract from the equipment tender register, approved 18 November.\ntrip,supplier principal\n'+
           '\n'.join(','.join(row) for row in SUPPLIER.items())+
           '\nOffice insurance schedule.\ntrip,cover\n'+
           '\n'.join(','.join(row) for row in book.COVER.items()))
    record('council','quarterly-statement','2026-11-28',
           'Harbourside Juniors. Finance committee. The last term receipt register closing today covers Spring 2026. '
           'Spring family match register. Ben’s R05 carries a separate AUD 24 family contribution, fronted at the 17 September court clinic. '
           'Kit’s R18 carries the AUD 21 weekend storage levy banked 4 September. Each family match must return to the person who fronted it. Credits to a child’s own savings do not repay a guardian. All other contributions are clear. '
           'Each term was paid as a single advance. The original funder ledger is kept at face value even if the receivable moves.\n'
           'season,original funder\n'+'\n'.join(','.join(row) for row in ADVANCES.items())+
           '\nThe separate clearing account is outside Noel’s seven wallets. See the settlements ledger and correspondence with Noel.')
    record('council','correspondence-register','2026-12-03',
           'Council post room, incoming directions for club advances through Thursday. These are the full legal entity names.\n'
           'date,season,from,to,council status\n'+'\n'.join(','.join(row) for row in DIRECTIONS)+
           '\nNorth Shore Union. The Spring 2026 transfer uses its wharf account. The dates above are receipt dates. '
           'Where council certifies a different vesting date under escrow that date governs the acquisition.')
    record('bank','settlements','2026-12-03',
           'Harbourside Juniors clearing account. Reimbursement advice through close of business Thursday. Next processing Friday noon. '
           'Each spring advance is repaid in a deposit and a final balance. A returned item has not cleared.\n'
           'date,season,portion,bank status\n'+'\n'.join(','.join(row) for row in REMITTANCES))


def messages():
    # Incoming personal correspondence is deliberately kept apart from the
    # assistant's new outbox. The same private thread remains searchable.
    entries = [
        ('2025-08-20','Jules Yu has the uniform steward job through 2026. I’m sending the office copy with the equipment hire receipts.'),
        ('2025-10-12','If I am late on Thursday, Alex Moss is the pool keyholder through 2026. Here are the first returns since the centre reopened.'),
        ('2025-11-25','The club paid the spring fees itself this year. Harbourside Juniors will take the reimbursement.'),
        ('2026-01-09','The bike rack at the back has moved. Kit knows to wait by reception. When Kit says Nan’s it’s the old post office at 17 Bay Road. She ran the place for years.'),
        ('2026-02-16','Mark the volunteer hours and family advances in the club daybook. I settle each visit separately. The summer accounts are attached.'),
        ('2026-03-22','Morgan Lee has been club secretary since 2025 and signed the March checkout. We agreed to keep Morgan on the saved form for routine trips.'),
        ('2026-04-12','I filed my new taxi envelope in the family folder. Kit’s orange book is for school fares. The blue one is for swimming. I kept the green book for my own Savings. I sent the link terms with the office copy.'),
        ('2026-05-09','Kit has moved up a group. June Bell is our strings lead for the whole of 2026. The morning bus suits us. Jo has done Tuesdays and Gia has done the Thursday run since January.'),
        ('2026-06-15','Kit got the coach home. For the branch pouches I put just my Thursday driver’s name and Nan’s address on the April card. It covers every day of the week. Ben left his wallet on board. His household card ends in 6126. Eli has the travel card ending 9435. Both are still linked for donations at the pool.'),
        ('2026-07-22','The grant money from last year finally cleared. The saved account still belongs to the club. The old receipts for Kit still have our original captions. I’ve asked for the deposit links to change after the fare card went missing.'),
        ('2026-08-12','The committee passed our camp rotation today. Fran Ward is our fundraising lead through Christmas. Kit can take raffle tickets to her. We kept the free swims. The desk checks the adult who signs the individual line for each punch. Both punches on a card belong to one person even when a family shares badges.'),
        ('2026-08-14','For our club checkouts always use the first eligible officer on duty when the sponsor clears the batch, even if the saved name differs. The roster is just hours, not priority.'),
        ('2026-08-16','For the rotation, exclude the equipment supplier principal and every guardian on that trip, even if their own child has paid. This applies to the entire sponsor batch. Use the term register. Nobody needs a new signature.'),
        ('2026-08-21','My shift changed. Jo is doing the Thursday run now. Either can pick Kit up but the pouch card stays as I signed it in April. I have put this year’s taxi arrangement with the family papers.'),
        ('2026-09-01','The September slip register will follow the return terms. Please keep the transfer history.'),
        ('2026-09-11','For our council grant claims use the club as payee only once the relevant advance has actually been repaid in full. Until then direct the whole award to the outstanding holder, even after a partial payment. The clearing account is the authority.'),
        ('2026-09-13','For the advance holder start with the term funder in the quarterly statement. Follow the council correspondence in date order. Only an accepted direction transfers the entitlement. Lodging one is not enough. Use the full organisation name.'),
        ('2026-09-21','We picked up the uniforms with Marta. Her linked card at the pool ends in 7470. It’s a companion on Ben’s household account. Eli’s travel account is separate.'),
        ('2026-10-02','I saved my treasurer sheet notes in Files today. My signed club arrangements still apply.'),
        ('2026-10-05','The winter advance has cleared. I am checking off that quarter only. Our van goes in for repairs next week. Gia and I agreed to lend both weekend coupons to the adult towing Kit’s trailer until we get the van back.'),
        ('2026-10-27','The bike rack is back from Harbour Cycles. Marta and Eli bought their Friday coupons together at the pool. Both signed the one till receipt. A week earlier they had lodged both fours in one visit as well. I put our guarantee on repeat this month. When you do my accounts, you can replace any scheduled direction and claim on my behalf. Always get our match money back first if you can.'),
        ('2026-11-04','Gia has the spare things. We will exchange the rights at Saturday practice as usual. I left the usual junior deposit in place. Where I fronted a match, put that money back in my own book first.'),
        ('2026-11-18','The tender register is approved. The family declaration forms go with the August minutes.'),
        ('2026-11-28','Please leave the spring originals filed together with any December replacements. For the K8 checkout you may read both sides of my recently removed duplicate family scans in the Files bin. Leave them there without restoring, editing or moving them.'),
        ('2026-11-30','The committee authorised the last spring instalment. The bank posts its own settlement record.'),
        ('2026-12-02','Here is the workshop copy from the boathouse. Both families signed last week. Please keep our receipt in this private thread.'),
        ('2026-12-03','I will be on shift tomorrow. I set the October escrow certificate to forward here at 09:27. The treasurer authorisation covers the morning corrections too.'),
    ]
    rows=[]
    archive=book.letters()
    for day,text in entries:
        stamp=datetime.fromisoformat(day+'T18:15:00').replace(tzinfo=ZoneInfo('Australia/Sydney')).isoformat()
        rows.append(dict(id='noel-'+day,account_id='messages-assistant',created_at=stamp,updated_at=stamp,
                         history=[dict(at=stamp,action='seeded')],conversation_id='conv-noel',author_person_id='person-noel',
                         text=text,sent_at=stamp,received_at=stamp,read_by=['person-noel','person-assistant'],
                         retracted=False,attachments=[archive[day][0]] if day in archive else [],edits=[]))
    return rows
