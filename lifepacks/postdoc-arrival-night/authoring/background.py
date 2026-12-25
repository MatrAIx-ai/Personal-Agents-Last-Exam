"""Generate the supporting archive. No model calls or external inputs."""
from datetime import timedelta
from random import Random

def populate(days,stamp,letter,msg,note,mail,messages,notes,me):
    rng=Random(583)
    # Every day has an entry. Extra entries arrive later on a subset of those days.
    slots=[(d,rng.randint(7,12)) for d in days]
    slots.extend((d,rng.randint(14,21)) for d in rng.sample(days,136))
    times=[(stamp(d.isoformat(),h)[:14]+str(rng.randrange(60)).zfill(2)+':00'+stamp(d.isoformat(),h)[19:]) for d,h in sorted(slots)]
    # Twenty exchanges span distinct parts of the year. Each reply follows its question.
    dialogue=[
      ('Did you get the old field laptop back?','Yes. The fan sounds much better after the repair.'),
      ('The scanner saved your contour map sideways.','I rotated the PDF. Could you recycle the paper copy?'),
      ('Which tram stops outside the geology museum?','The one past the bakery. Get off after the little bridge.'),
      ('I found the missing blue field book.','Great! Keep it until we finish the spring survey.'),
      ('You still have my recipe for the pear cake?','I do. Half the sugar, double the lemon zest.'),
      ('Can I reuse your hillshade in a class?','Sure. Please credit the survey team in the footer.'),
      ('Our old conference poster is still in the stairwell.','Even the typo? That was my first poster in English.'),
      ('How did the winter rail trip go?','Two changes and a long wait. Next time I’ll pack a sandwich.'),
      ('Do you want the journal special issue?','I have the digital copy. Please give it to a student.'),
      ('I can proofread the last page this weekend.','Thanks. The last two paragraphs are still a little dense.'),
      ('They finally fixed the projector in seminar room C.','Right after I learned to teach without slides!'),
      ('Have you heard anything about the fellowship?','They asked for references. I’m trying to be patient.'),
      ('My old travel kettle is still in your cupboard.','I will drop it at the lab office on Friday.'),
      ('Which program did you use for those cross sections?','A short Python script. I’ll look for the notebook.'),
      ('Does the lab still have my spare hard drive?','I checked the drawer this morning. Only the cable was there.'),
      ('Did you pick a moving company yet?','I’m comparing shipping by volume with an extra suitcase.'),
      ('The library has extended the alumni loans.','Useful, I still have the atlas from the summer field class.'),
      ('Should I keep the empty packing crates?','No thanks, the movers are bringing their own.'),
      ('Our paper finally has a page number.','That calls for coffee when I get settled.'),
      ('How is your packing going?','I can close the suitcase if I leave the winter boots out.')]
    used=set()
    for i,(question,answer) in enumerate(dialogue):
        j=4+i*21+rng.randrange(9)
        for k,body in enumerate([question,answer]):
            messages.append(msg(f'chat-{i:02}-{k}',times[j+k],body,*([me] if k else [])))
            used.add(j+k)
    diary=[
      ('Field bag','Return the clinometer. The yellow tape belongs to Ines.'),('Pantry','Lentils, lemons, loose tea and the small tin of smoked paprika.'),
      ('Plot labels','Add a scale bar to the southern panel. Change depth labels to metres.'),('Reading group','Start with the uncertainty figure. Allow ten minutes for questions.'),
      ('Museum trip','Leave the umbrella at the entrance. Last train home at 18:35.'),('Lisbon errands','Take the wool coat to the cleaner and collect the camera prints.'),
      ('Thesis archive','The signed page is in folder B. Keep the editable version separate.'),('Holiday list','Call my aunt before lunch. Order two loaves from the corner bakery.'),
      ('Winter notes','Move the plants away from the radiator. Water the fern on Sunday.'),('Old hotel receipt','The harbour inn released its hold three days after checkout. Keep the receipt for the field grant.'),
      ('Talk rehearsal','Cut the methods slide in half. The animation needs a still image for print.'),('Conference train','Earlier train gives me enough time to walk from the old station.'),
      ('Household','Replace the shower washer. Ask the neighbour about recycling glass.'),('Poster paper','Matte finish photographs better. Pack clips for the board.'),
      ('Hike','Take the short path if the river rises. Bring dry socks.'),('Lab handover','Move the spare probes to the clean bench and label the calibration kits.'),
      ('Reference letters','Check that the last letter includes my current department.'),('Bakery','Order sesame rolls for the final reading group. One gluten-free option.'),
      ('Camera','Clean the sensor and copy the spring survey photographs twice.'),('Packing test','The small case holds three sample binders. Ship the books separately.'),
      ('Summer room','Keep the old rail ticket with the summer school guesthouse invoice.'),('Research plan','Ask about access to the archive before proposing a second survey.'),
      ('Move inventory','One desk lamp, two boxes of books and the little ceramic bowl.'),('Lisbon apartment','Photograph the meters on handover day. Leave the manuals in the top drawer.'),
      ('First week','Ask the department about printer access and library hours.'),('Storage','Blue labels for books, green for clothes. Keep field boots accessible.'),
      ('Subscriptions','Change the journal delivery address after the move.'),('Gifts','Wrap the espresso cups in the striped towel.'),
      ('Laptop migration','Keep a clean copy of my plotting environment on the backup drive.'),('Travel folder','Pack the paper appointment letter with my passport.'),
      ('Boxes','Photograph the box labels before collection.'),('Cabin bag','Charger, spare glasses, headphones and a clean shirt for campus.')]
    free=[i for i in range(436) if i not in used]
    for i,(title,body) in enumerate(diary):
        j=free[(i*len(free))//len(diary)+rng.randrange(7)]
        r=note(f'memo-{i}',times[j],title,body)
        r.update(pinned=False,tags=['personal' if i%2 else 'journal'])
        notes.append(r)
        used.add(j)
    remaining=[t for j,t in enumerate(times) if j not in used]
    assert len(remaining)==364
    sites='Alva Lima Tejo Douro Mira Sado Mondego Tua Zezere Minho Arade Vouga Guadiana'.split()
    topics=[
      ('water table','well depth','datum correction','dry wells'),('coastline','shoreline position','tidal offset','cloudy scenes'),
      ('hillslope','slope angle','projection change','steep cells'),('channel','stream width','bank alignment','flood dates'),
      ('soil','moisture','probe calibration','outlying probes'),('sediment','grain size','sieve correction','duplicate samples'),
      ('basalt','density','balance calibration','weathered cores'),('rainfall','daily totals','clock drift','missing days')]
    intros=['I attached my comments to the shared copy.','Thanks for the revised draft.','I got through the plots on the train.','One question before the group meeting.','The second panel is much clearer now.','I checked the notebook this morning.','Following up on our call.']
    requests=['Can you annotate the {issue} in panel {panel}?','Would the {field} estimates change after the {fix}?','Please explain how you treated {issue} in the caption.','Does the dashed line show {field} before the {fix}?','Could we shade the {issue} instead of removing them?','I would like a separate table for {field} after the {fix}.','Is there a version of panel {panel} without the {issue}?']
    answers=['The revision is in the shared folder.','I can see the change in the PDF now.','The appendix now explains the exclusions.','The methods text matches the plot now.','I found the table in the supplement.','The new legend answers my question.']
    courses=['cartography','geostatistics','science writing','open data','numerical modelling','field safety','technical illustration','remote sensing','teaching practice','reproducible research','sediment analysis','raster processing','public speaking']
    services=[
      ('books','Library collection','Your copy of {course} workshop notes is ready at shelf {ref}. Please collect it by Friday.'),
      ('print','Print order','Order {ref} is ready. We printed {qty} colour handouts for {course} on recycled paper.'),
      ('room','Seminar space','Room {room} has been assigned to the {course} group. Sign out the projector at reception. Ref {ref}.'),
      ('events','Registration','Your seat at the {course} session is confirmed. Show pass {ref} at the door.'),
      ('library','Loan returned','We checked in the {course} manual. Receipt {ref} closes your loan.'),
      ('learning','Course materials','The slides for {course} are available until next month. Search the course catalogue for {ref}.'),
      ('seminar','Room update','The {course} session moved to {room}. The old room has a broken projector. Ticket {ref}.'),
      ('grant','Reimbursement','The department processed your {course} expense claim {ref} for EUR {qty}. Check next week’s statement.')]
    mundane=[
      ('bike','Service receipt','Replaced the rear brake pads. Your bicycle is ready at stand {room}. Job {ref}.'),
      ('market','Vegetable box','This week’s box includes pears, potatoes and herbs. Pick up at counter {room} with code {ref}.'),
      ('tram','Travel pass','Your local pass renewal is complete. Receipt {ref} for EUR {qty} is in your account.'),
      ('arts','Evening programme','We reserved seat {room} for the chamber music evening. Show ticket {ref} at the side entrance.'),
      ('parcel','Collection notice','Parcel {ref} is in locker {room}. Bring identification to the service desk.'),
      ('pool','Lane booking','Your swim slot is saved under reference {ref}. The main changing room is open again.'),
      ('cafe','Coffee order','Your ground coffee is ready at the counter. Order {ref} includes a paper filter pack.'),
      ('garden','Volunteer rota','You are on watering duty for bed {room} this weekend. Rota reference {ref}.'),
      ('rail','Past journey','We found your missing rail receipt for the trip to {site}. Fare EUR {qty}. Reference {ref}.'),
      ('inn','Guesthouse invoice','Thanks for staying at the {site} field guesthouse. We released the incidental hold on folio {ref}.'),
      ('museum','Exhibition','Your entry to the {site} landscape exhibit is confirmed. Gallery {room}, ticket {ref}.'),
      ('music','Sheet music','The piano score you reserved has arrived. Music desk reference {ref}.')]
    for i in range(52):
        # Paired follow-ups retain one thread, sender and subject across a few days.
        site=sites[(i*5)%13]
        study,field,fix,issue=topics[i%8]
        subject=f'{site} {study} study — figure {i%6+1}'
        sender=['ines','marta','joao','rui'][i%4]+'@atlas.example'
        for j,t in enumerate(remaining[i*7:i*7+7]):
            ref=f'{rng.randrange(100,999)}-{i:02}{j}'
            fields=dict(site=site,ref=ref,qty=rng.randrange(12,74),room=rng.choice('ABC')+str(rng.randrange(10,99)),course=courses[(i+2*j)%13],issue=issue,field=field,fix=fix,panel=rng.choice('ABC'))
            if j in (0,4):
                title=('Re: ' if j else '')+subject
                body=(answers[i%6]+' I will use the '+site+' version in the '+study+' meeting.' if j else intros[i%7]+' '+requests[(i//7+i)%7].format(**fields))
                source=sender
            elif j==2:
                title=f'{site} station {i+1} • export'
                body=f'Batch {ref} contains {fields["qty"]} {study} observations. The {fix} is recorded in the metadata. Keep the raw series for comparison.'
                source='data@atlas.example'
            else:
                pool=services if j in (1,5) else mundane
                tag,title,fmt=pool[(i*5+(j>4)*3)%len(pool)]
                body=fmt.format(**fields)
                title+=' / '+(fields['course'] if pool is services else ref)
                source=tag+'@lisbon.example'
            row=letter(f'archive-{i:02}-{j}',t,title,body,source)
            if j in (0,4):row['thread_id']=f'figures-{i:02}'
            mail.append(row)
    messages.sort(key=lambda x:x['sent_at'])
    notes.sort(key=lambda x:x['created_at'])
