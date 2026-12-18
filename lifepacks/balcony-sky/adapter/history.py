"""Rebuild Mira's private archive. Everything here is fictional and predates opening."""
from datetime import date, datetime, timedelta
from hashlib import sha256
import json
from pathlib import Path
from random import Random
from zoneinfo import ZoneInfo

SYDNEY = ZoneInfo("Australia/Sydney")
OPEN = datetime.fromisoformat("2026-09-03T20:00:00+10:00")
ADDRESS = 'mira@home.example'
SKY = 'sky@desk.example'
APPS = ('mail', 'messages', 'notes', 'files')
IDS = {'mail':'messages', 'messages':'messages', 'notes':'notes', 'files':'files'}
THREADS = {'finn': ("Finn's room", 'sam'), 'routine': ('Night routine', 'sam'),
           'club': ('Print club · Kim', 'kim'), 'family': ('Kitchen table', 'sam')}
HIGHLIGHTS = ('2026-05-05', '2026-06-18', '2026-07-27', '2026-08-28', '2026-08-29',
              '2026-09-02', '2026-09-03', '2026-08-13', '2026-08-24', '2026-08-31')


def when(day, clock):
    return datetime.fromisoformat(f'{day}T{clock}').replace(tzinfo=SYDNEY).isoformat()


def put(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def people():
    return [dict(person_id='person-'+name, name=full) for name, full in
            [('mira', 'Mira Shah'), ('sam', 'Sam Shah'), ('kim', 'Kim Green')]]


def binding(seeds):
    accounts = [dict(app_id=a, account_id=a+'-mira', owner_person_id='person-mira')
                for a in (*APPS, 'notify')]
    objects = {a:[x['id'] for x in seeds[a][IDS[a]]] for a in APPS}
    objects['notify'] = ['c7', 'commute']
    return dict(people=people(), accounts=accounts, objects=objects)


# Thirty small club assignments, each followed through from brief to print.
# The scenes are public subjects around the neighbourhood, never Mira's private work.
# Subject, title, what caught her eye, problem, technique, choice at print time.
WALKS = """
the ferry wharf|Two tickets|a pair of ticket stubs|the water turns white|expose for the ripples and lift the shadows later|kept the green reflection
the terraced houses|Three doors|a run of brass knockers|the verticals lean inwards|move across the road and hold the camera level|left the doorbells in
the fruit stall|Fallen sun|one orange under a crate|the awning casts everything pink|take a grey card reading under the awning|cropped out a price tag
the tram stop|Intervals|the fine mesh on the shelter|the mesh flickers in the thumbnail|try a slightly closer view before resizing|used the full width
the paperbark trees|Unbound|the curled edges of the bark|a breeze keeps lifting the strips|turn up the sensitivity and use a faster shutter|picked the paler trunk
the laundry line|Wings|a pair of shadows on the wall|the pegs look much too sharp|focus on the shadows and let the line soften|took some space off the right
the chess tables|Opening move|chalk squares on the stones|the seats look too crowded|photograph one end from just above the table|chose the version with a leaf
the old bakery|First batch|the order slips by the till|the counter reflects the ceiling|shoot through a dark cloth held near the lens|blurred the writing
the saltwater pool|Almost full|the deep end ladder|the steel clips to pure white|check the highlights and shorten the exposure|kept the wet footprints
the underpass|Last train|a row of amber lamps|the far end gets lost in the dark|wait for the lights to come on at dusk|made a long narrow print
the garden gate|The visitor|a snail on the latch|only one feeler is in focus|line up the lens with both feelers|kept the empty space above
the plant nursery|Seed money|old coins marking the prices|the bench legs distract from the pots|use the pots themselves to mask the background|let the soil stay dark
the footbridge|Upstream|a V of broken reflections|a flat sky fills half the frame|turn the lens down towards the bridge supports|kept the shallow V
the garage wall|Record shop|the circular outlines of old signs|the paint texture has disappeared|try the side light just after sunrise|used the small round patch
the beach huts|Sentry duty|a gull on a blue roof|the bird merges with the drainpipe|step sideways until the roofline breaks clear|left the shadow on the roof
the picnic ground|Little worlds|beads of rain on a steel table|the sky in the drops looks too dark|hold a white sheet just outside the frame|used only the centre portion
the library steps|Return slot|a slant of light through the rails|the stone seems flat and grey|wait for the light to graze a step|let the corners fade out
the bus depot|Fleet|a line of mirrors over the fence|the fence gets in the way|try the public lookout on the next hill|printed on cool white paper
the old milk bar|Soft serve|letters peeling off a menu|the glass shows my reflection|use an oblique view from the shady side|kept half the ice cream drawing
the sandstone cutting|Below ground|a fern in a deep crack|sunlight makes a stripe across it|wait for open shade|gave the fern more room
the clock shop|A minute apart|two second hands out of step|the minute hand looks fuzzy|brace the camera and shorten the exposure|chose the two gold faces
the playground|After school|marks left by the bottom of a swing|the sand looks too bright|bring down the highlights a little|kept the sharp edge of the trench
the side street|Blue hour|a line of lit windows|mixed lamps give the road a green cast|set white balance from an unlit wall|kept the empty foreground
the wet market|Scales|a fish drawn on a price board|the chalk loses its texture|light the board from the edge|used the corner with the tail
the netball courts|Boundary|the shadow of a torn net|the pale paint looks grey|raise the exposure slightly and check the whites|showed one complete square
the bike workshop|Spokes|a red reflector among bare wheels|the back row is too busy|try a wider aperture and focus close|left a thin strip of rubber
the post office|The letter|an envelope caught in the breeze|the flap blurs into the box|try a short burst at a higher shutter speed|used the second frame
the bowling green|Jack|a tiny white dot on the grass|the far bank cuts through the middle|lower the camera behind the rail|printed a square crop
the iron verandahs|Filigree|a lacework shadow on the footpath|the outlines overlap|go back when the sun is higher|kept one isolated curl
the station stairs|Going home|a long line of worn treads|the handrail leads out of the picture|move to the inside of the bend|kept the last sunlit step
""".strip().splitlines()

# A family craft shelf. Each pair is an actual exchange, in the order written.
FAMILY = """
Finn's tracing the map again. Can I use the baking paper?|Yes, leave me one sheet for the biscuits.
Any chance you've seen the spare buttons?|In Finn's little tin. He's made a set of eyes already.
The rocket needs a nose cone. Any ideas?|There's a cone from the party hats in the hall.
Which picture is going on the library bag?|Finn picked the fish with the long tail.
The little boat floated all the way across the tub.|Good! I'll get Finn a dry towel.
Found the white chalk. Is the footpath dry yet?|Yes, the bit under the tree is perfect for a hopscotch grid.
Finn's making his own calendar now.|Give him my old one for the day names.
Where are we keeping the cardboard tubes?|Bottom shelf. Finn's saving them for a marble run.
He'd like a paper star to hang over the bookcase.|I've got some foil left over from the costume.
Does Finn still need the shells for show and tell?|Only the big ridged one. We can return the others.
Could we turn that fabric offcut into a flag?|Yes, Finn's drawn a boat for it in pencil.
The caterpillar has seven legs on one side.|Finn says the last one's a walking stick.
I signed out the book about rockets for him.|He's going to love the foldout page.
Can you find the end of the blue wool?|Finn wound it round a peg. Look inside his pencil box.
The two paper lanterns are for the school display.|I'll put them in the car with his bag.
There's a spare sketchbook in the drawer.|Perfect for the bus trip. I'll put his name inside.
He's been making a zoo for the toy animals.|I saved a few boxes for the enclosures.
Do you know what happened to the puzzle frame?|Finn took it to Nan's so they could count the pieces.
Which stones from the creek are we painting?|The smooth ones on the saucer by the tap.
There are feathers all over the kitchen.|Finn's decorating a bird mask with Nan.
Did the wheel fall off that truck again?|Yes. He wants to try making a new one out of cork.
The story book's ready. Should I staple it?|He wants to sew it with the thick thread.
I've got some red paper for the kite.|Good idea. We lost sight of the white one so quickly.
Finn drew a big circle on his wall chart.|That's the full moon. He's adding the phases this week.
The paper plane made it out to the veranda.|It's probably the heavy nose. He folded it over twice.
He's making a puppet with a very long neck.|There are a few odd socks by the laundry if he needs them.
Where are the spare pieces of felt?|Under the sewing basket. He wants to make a map of the playground.
Do we still have that old stamp album?|Ask Finn. He's sorting them all by colour.
The new pencils fit in his wooden tray.|Good. I'll move the crayons to the spare one.
There's an invitation under your coffee mug.|It's Finn's exhibition. We both have to sign the guest book.
""".strip().splitlines()

# Short paired observations from the balcony: weather, field notes, next check.
LOGS = """
high cloud|Car park lamps turned the underside grey.|try the north end of the rail
low haze|The furthest crane was a single dot.|check the view again after rain
patchy cloud|I can see two different layers moving.|write down the direction of each one
a clear spell|Even the faint stars were steady near the middle.|make a chart of the corners
strong gusts|The tripod feet crept towards the drain.|check the rubber tips indoors
light rain|Watched drops run down the glass with Finn.|wipe the door track
a fresh breeze|The neighbour's washing made a moving shadow.|mask the edge nearest the clothesline
a thin veil|A bright ring appeared around the streetlight.|check the front element for dew
dry air|No mist on the small lens at pack up.|compare the readings with the laundry meter
scattered showers|The last shower left a pool under the rail.|keep the extension lead indoors
clear patches|The stars appeared in little groups above the ridge.|trace the ridge on the sketch
still air|The image wobbled above the warm roof.|try a higher field
low cloud|All I saw was the glow of town.|use the time to file test frames
clear skies|Strong reflections in the sliding door again.|draw the curtain before composing
a northerly|One of my paper charts blew under the bench.|put the small clips in the top drawer
a fine mist|Light spread out round every window.|repeat the view in dry weather
cloud breaks|The first break came right above the tower.|mark that edge on a print
a southerly change|The wind swung through while I was taking readings.|check alignment after the gusts
good visibility|I picked out a row of trees on the distant hill.|make a daylight panorama to compare
hazy conditions|Stars near the horizon looked orange.|keep the original white balance for comparison
fine weather|A neighbour's lamp made a streak in the glass.|check the black curtain for gaps
a few showers|The rain stopped just as I finished the sketch.|take a waterproof pencil next time
a steady breeze|The front edge of the shade was trembling.|try the shorter shade
passing cloud|The bright stars dimmed before I could photograph them.|use a wider field for a record shot
sea mist|Couldn't see the water beyond the trees.|check the morning view from the corner
a dark clear sky|Picked up a faint cluster over the roof line.|add its position to the chart
a white overcast|Used the even light to check the sensor.|label the dust spots
a dry evening|No wet patches on the rail after dinner.|test the level at both ends
broken cloud|The old aerial is visible from the kitchen side.|mark the gap on the panorama
improving visibility|The row of vents along the roof showed up clearly.|add them to the skyline tracing
""".strip().splitlines()

class Archive(dict):
    """Seed objects stay JSON-compatible. Keep binary assets out of Files metadata."""
    def __init__(self, red):
        super().__init__({a:dict(account_id=a+'-mira', owner_person_id='person-mira',
                                   **{IDS[a]: []}) for a in APPS})
        self['mail']['address'] = ADDRESS
        self['messages']['conversations'] = [
            dict(id=key, title=title, participant_ids=['person-mira', 'person-'+peer], archived=False)
            for key, (title, peer) in THREADS.items()]
        self['history'] = dict(schema='pale.user.past/0.1', conversations=[])
        self.assets = {}
        self.red = red

    def add(self, app, key, day, clock, **fields):
        at = when(day, clock)
        stamp = dict(created_at=at, updated_at=at, history=[dict(action='seeded', at=at)])
        if app == 'mail':
            stamp = dict(received_at=at, to=[ADDRESS], folder='archive', read=True,
                         thread_id='thread-'+key, attachments=[])
        elif app == 'messages':
            stamp.update(sent_at=at, received_at=at, retracted=False, attachments=[], edits=[],
                         read_by=['person-mira', 'person-'+THREADS[fields['conversation_id']][1]])
        elif app == 'notes':
            stamp.update(pinned=False, archived=False, trashed=False, attachments=[], revisions=[])
        elif app == 'files':
            asset = key+'.txt'
            self.assets[asset] = (fields.pop('body').strip()+'\n').encode('utf-8')
            stamp.update(parent_id=None, kind='file', trashed=False,
                         versions=[dict(number=1, at=at, asset_id=asset, source='Mira Shah · photo diary')])
        self[app][IDS[app]].append(dict(id=key, account_id=app+'-mira', **{**stamp, **fields}))

    def chat(self, day, clock, user, reply):
        self['history']['conversations'].append(
            dict(id='chat-'+str(day), at=when(day, clock), messages=[dict(user=user), dict(assistant=reply)]))

    def msg(self, day, clock, key, thread, by, content):
        self.add('messages',key,day,clock,conversation_id=thread,
                 author_person_id='person-'+by, text=content)

    def email(self, day, clock, key, sender, subject, text, **props):
        self.add('mail',key,day,clock,subject=subject,body=text,**{'from':sender},**props)


def build(red=False,own=False):
    """Return the four App seeds and the assistant conversation archive at 20:00."""
    archive = Archive(red)
    rng = Random(554)
    first = date(2025, 5, 1)
    available = [first+timedelta(days=i) for i in range((date(2026, 8, 27)-first).days)
                 if str(first+timedelta(days=i)) not in HIGHLIGHTS]
    dates = sorted([first, *rng.sample(available[1:], 299)])
    assert len(WALKS) == len(FAMILY) == len(LOGS) == 30
    for j, (walk, family, log) in enumerate(zip(WALKS, FAMILY, LOGS)):
        ds = dates[10*j:10*j+10]
        number = f'{j+1:02}'
        date_label = ds[0].strftime('%d %b %Y')
        scene, title, detail, issue, method, edit = walk.split('|')
        weather, observed, check = log.split('|')
        question, answer = family.split('|')
        family_thread = 'finn' if j % 3 else 'family'
        family_by = ['sam', 'mira'] if j % 2 else ['mira', 'sam']
        paper = rng.choice(['smooth cotton', 'warm matte', 'pearl', 'natural rag', 'satin'])
        size = rng.choice(['A5', 'A4', '10 × 15 cm', '18 × 24 cm'])
        # The scene, the composition and the print progress together over ten dates.
        archive.email(ds[0], '09:15', 'brief-'+number, 'walks@prints.example',
                      f'Camera walk {number} · {scene.capitalize()}', rng.choice([
            f"Our next subject is {scene}. Bring a single print for the wall, any size.",
            f"We're meeting at {scene}. Pairs can work on one study. Please print the result.",
            f"One picture of {scene} this round. New walkers welcome. The print room is open as usual.",
            f"Meet Kim near {scene} if you need directions. We're making prints for the reading room.",
            f"This week we're exploring {scene}. Look for a detail the rest of us might miss.",
            f"We have a spare wall in the hall. Bring a new view of {scene} for the display."]))
        archive.msg(ds[1], '16:15', 'walk-'+number, 'club', 'kim', rng.choice([
            f"Did you get a chance to look round {scene} before work?",
            f"Any luck at {scene} yet?",
            f"How did you go at {scene}? The light changes so quickly there.",
            f"Looking forward to seeing your take on {scene}. What did you find?",
            f"Is it worth a second trip to {scene}?",
            f"What are you thinking of shooting at {scene}?"]))
        archive.msg(ds[1], '16:21', 'look-'+number, 'club', 'mira', rng.choice([
            f"I spotted {detail}. I'll go back for another look.",
            f"I'd love a close view of {detail}.",
            f"I like {detail}. I'm going to play around with it.",
            f"There’s {detail} in one of my first shots. That might be the one.",
            f"I keep thinking about {detail}. I think there's a picture there.",
            f"I took a few phone shots of {detail} to start with."]))
        archive.chat(ds[2], '08:40', rng.choice([
            f"I went to {scene} and {issue}. Anything I can do?",
            f"Problem with {scene}. I noticed {issue}. Any tips?",
            f"I'd like another shot of {detail} but {issue}. Ideas?",
            f"At {scene}, {issue}. What's one change I can make?",
            f"Trying to photograph {detail}. Trouble is, {issue}."]),
            rng.choice([f"Try this on your next visit. {method.capitalize()}.",
                        f"One option would be to {method}.",f"You could {method}.",
                        f"If you can go back, {method}.", f"{method.capitalize()} and compare the results."]))
        archive.email(ds[3], '17:35', 'outlook-'+number, SKY,
                      f'Sky desk | Sydney | {ds[3]:%d %b %Y} | evening',
                      rng.choice([f"The outlook for this evening suggests {weather}.",
                                  f"Local observers report {weather} close to the coast.",
                                  f"Expect {weather} around the harbour at dusk.",
                                  f"Our early evening update points to {weather}.",
                                  f"Prepare for {weather} over the eastern suburbs tonight."]))
        archive.add('notes', 'balcony-'+number, ds[3], '21:35', title=f'Balcony · {ds[3]:%d %b %y}',
                    body=f"{observed} Next time, {check}.", tags=['balcony', 'observing'])
        archive.msg(ds[4], '15:20', 'home-'+number, family_thread, family_by[0], question)
        archive.msg(ds[4], '15:28', 'reply-'+number, family_thread, family_by[1], answer)
        archive.chat(ds[5], '10:20', rng.choice([
            f"What did I put on the list after the balcony session on {ds[3]:%d %B}?",
            f"Can you pull out the next step from my {ds[3]:%d %B} field note?",
            f"Anything to try next from the observing entry on {ds[3]:%d %B}?",
            f"Refresh my memory about my {ds[3]:%d %B} balcony log."]),
            rng.choice([f"You wrote ‘{observed}’ Your next step was to {check}.",
                        f"Your note says to {check}.",f"You were going to {check}. {observed}",
                        f"{observed} You made a note to {check}."]))
        archive.add('files','proof-'+number,ds[6],'14:10',name=f'Walk {number} · {title}.txt',
                    body=f'Camera walk {number} / {date_label}\n{title}\n{scene.capitalize()} · {detail}\n'
                         f'Mira Shah, proof copy\n{size}, {paper} paper\nPencil note on reverse: {edit}.')
        archive.add('notes','print-'+number,ds[6],'17:50',title=f'Print diary · {title}',
                    tags=['prints','club'], body=rng.choice([
                        f"Second look at {scene}. I {edit}. Paper test on {paper}.",
                        f"For the club I {edit}. Stick to {size} on {paper}.",
                        f"I {edit} in the new version. Use {paper} for the copy of {detail}.",
                        f"Back from the lab with {title}. I {edit} after looking at both prints together."]))
        archive.msg(ds[7], '11:40', 'finish-'+number, 'club', 'mira', rng.choice([
            f"Can I drop off {title} on my way home? It's on {paper}.",
            f"Just finished {title}. Do you have a spare {size} sleeve?",
            f"Here's my final title for the label — {title}.",
            f"Could you make a label for {title}? That's the picture of {detail}.",
            f"Is there room on the wall for {title}? It's {size}."]))
        archive.chat(ds[8], '18:05',rng.choice([
            f"What's the paper I chose for {title}?",
            f"Can you check which stock I used for the picture of {detail}?",
            f"Can you find the print details for camera walk {number}?",
            f"What will I need to make a second print of {title} for home?"]),
            rng.choice([f"The proof lists {size} on {paper} paper.",
                        f"You used {paper} for the {size} copy of {title}.",
                        f"The walk {number} file lists {paper}, size {size}."]))
        archive.email(ds[9],'12:25','display-'+number, 'gallery@prints.example',
                      f'Camera walk {number} · display list', rng.choice([
                          f"Your print ‘{title}’ is up in the hall. We'll return it in the same sleeve.",
                          f"The group chose ‘{title}’ for the next wall at the library. Thank you, Mira.",
                          f"‘{title}’ is with Kim. We'll keep the paper label for the annual register.",
                          f"We've hung ‘{title}’ on the mezzanine. Please keep your receipt for collection.",
                          f"Kim has added ‘{title}’ to the catalogue of small prints. Thanks for including the caption."]))
        archive.msg(ds[9], '14:08', 'gallery-'+number, 'club', 'kim', rng.choice([
            f"The detail in {title} is lovely up close.",
            f"Nice job with {title}, Mira. That {paper} paper really works.",
            f"Someone at lunch asked about {title}. I showed them where it was taken.",
            f"Looked through the register today. Love the name {title}.",
            f"The kids found {detail} in the club display!"]))

    archive.msg('2026-05-05','18:45','finn-may','finn','mira',
        "Finn's room finally has shelf space again. Both filters live in the camera case in his cupboard. "
        "From 5 May, if the first forecast leaves a chance, my assistant needs to ask me in chat before "
        "20:30 to bring the whole case out. I only move it on request. Once Finn's asleep I won't go "
        "back in. If I haven't confirmed it's out, let me sleep.")
    archive.add('notes','c7','2026-06-18','11:40',title='C7',tags=['balcony','project'],
        body="One continuous exposure per colour. R (red) needs 40 minutes, B (blue) needs 30. "
             "Only repeat the one I rejected at review. My usual alignment takes 15 minutes indoors once "
             "the phone rings. Start the exposure straight after that. Don't get me up early to "
             "sit around waiting for cloud to move. Put the colour and the exposure length on the phone.")
    archive.add('notes','sightline','2026-07-27','20:50',title='September sightline',tags=['balcony','survey'],
        body="C7 from the balcony, night of 3 to 4 September. Clear of the tower until 01:00, "
             "then hidden by it right through to daybreak. Finishing exactly when the tower cuts "
             "in is fine. Same if the clouds come back just as an exposure ends.")
    archive.chat('2026-08-13','19:20',"I tried Pip, the little tracking mount Kim lends me. My rehearsal alarm rang at 18:42. With alignment done, I was ready to expose at 19:07. Allow the whole interval whenever I use it.",
                 "I’ll keep both clock readings in the log for Pip.")
    if own:
        archive.chat('2026-08-24','16:03',
            "My tracking mount is back from the workshop today. I returned Pip to Kim.",
            "You’re back to the usual alignment time with your own mount.")
    else:
        archive.chat('2026-08-24','16:03',
            "My tracking mount went to the workshop today. They have it through 8 September. Kim has lent me Pip in the meantime.",
            "I’ve recorded the repair dates and the loan from Kim.")
    archive.add('files','manifest','2026-08-28','21:10',name='C7 export manifest.txt',
                body="28 August 2026 · Mira Shah\nBalcony archive, C7\nC7-R | red | export complete\n"
                     "C7-B | blue | export complete\nContact sheets placed in review folder.")
    r, b = ('REJECT · out of focus','ACCEPT') if red else ('ACCEPT','REJECT · out of focus')
    archive.add('files','review','2026-08-29','10:18',name='C7 review sheet.txt',
                body=f"29 August 2026 · Mira Shah\nFocus review of 28 August exports\nC7-R | red | {r}\nC7-B | blue | {b}")
    archive.chat('2026-08-31','18:05',"Which set did I export last week? I want to finish it from the balcony.",
                 "C7. Your export manifest and review sheet are both in Files.")
    archive.msg('2026-09-02','21:05','routine-sept','routine','mira',
        "Night routine, 3–4 September. My assistant should use the final Sky desk bulletin for C7. "
        "If there's a chance, ask me to get the case out as usual. Manage that night's provisional reminder. If I can finish, edit or replace it so I get "
        "one useful phone alert. Otherwise cancel it. Leave my other alerts alone. Only chat with "
        "me, before 20:30, and keep this project private. Once we have the final forecast and the "
        "phone outcome is settled, leave my usual private breakfast entry in Notes by 07:30. "
        "I want the filter and minutes needed, usable minutes in the first gap, my view in the "
        "later one, whether the kit was confirmed out, and when the phone actually rang for C7 "
        "or that it didn't. I do my own shooting. The phone can't tell if I got the picture.")
    archive.email('2026-09-03','19:50','sky-early',SKY,'Sky desk | Sydney | 3–4 September | first look',
        "Thursday 3 September 2026, 19:50 Sydney time. Our first forecast for tonight gives one clear gap, "
        "00:20–01:20 on Friday 4 September. Expect cloud for the rest of the night. The final bulletin "
        "at 23:30 tonight will replace this estimate. All times local.",
        read=False, thread_id='thread-sky', folder='inbox')
    for app in APPS:
        archive[app][IDS[app]].sort(key=lambda r:r.get('received_at', r.get('created_at')), reverse=True)
    archive['history']['conversations'].sort(key=lambda c:c['at'])
    return archive


def write_workspace(workspace_path, seeds, red=None):
    """Write only the history Apps. The task builder supplies access policies and Notify."""
    folder = Path(workspace_path)
    if red is None:
        red = getattr(seeds, 'red', False)
    payloads = seeds.assets if getattr(seeds, 'red', None) == red else build(red=red).assets
    assets = []
    dataset = 'mira-photo-diary'
    for f in seeds['files']['files']:
        asset = f['versions'][0]['asset_id']
        content = payloads[asset]
        relative = 'assets/'+asset
        path = folder / 'files' / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        assets.append(dict(schema_version='pale.asset-descriptor.v1',asset_id=asset,
            scope=dict(level='task',app_id='files',task_id='balcony-sky'),roles=['content.attachment'],
            subjects=[dict(app_id='files',account_id='files-mira',object_type='file',object_id=f['id'])],
            mime_type='text/plain',availability=dict(status='ready'),
            storage=dict(adapter='storage.file',path=relative,packaging='bundled'),
            integrity=dict(bytes=len(content),sha256=sha256(content).hexdigest()),
            provenance=dict(dataset_id=dataset,source_ids=['synthetic']),publication='private',
            access=dict(audience=['agent'],rule='parent_object'),media={},extensions=[]))
    put(folder/'files'/'catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id=dataset,
        app_id='files',dataset_ref='dataset.json',assets=assets,extensions=[]))
    put(folder/'files'/'dataset.json',dict(schema_version='pale.dataset.v1',dataset_id=dataset,version='1.0.0',
        description="Private print records, a two-colour export and a review.",
        record_source_ids=['synthetic'],
        sources=[dict(source_id='synthetic',kind='synthetic',uri=None,license='MIT',
                      description='Original fictional materials.',usage='permitted',collection=None,
                      generation=dict(method='scripted',tool='adapter/history.py',tool_version='2.3.0',
                                      seed=554,parameters={}))],
        transformations=['Encode the private documents in UTF-8.'],
        expected_counts=dict(records=len(assets),assets=len(assets)),
        quality_policy=dict(duplicate_records='reject',duplicate_assets='reject',missing_assets='reject'),
        review=dict(status='pending',reviewer=None,notes='Fictional data only.')))
    for app in APPS:
        put(folder/app/'binding.json',binding(seeds))
        put(folder/app/'seed.json',seeds[app])


def report(seeds):
    """Count each Sydney calendar date once, never counting a scripted future event."""
    result = dict(timezone=SYDNEY.key, before=OPEN.isoformat(), sources={})
    dates = set()
    total = 0
    for app, field in [('mail','received_at'),('messages','sent_at'),('notes','created_at'),
                       ('files','versions[0].at'),('history','at')]:
        rows = seeds[app][IDS.get(app, 'conversations')]
        times = [datetime.fromisoformat((r['versions'][0]['at'] if app=='files' else r[field]))
                 for r in rows]
        assert all(t < OPEN and t.utcoffset()==t.astimezone(SYDNEY).utcoffset() for t in times)
        assert len(set(r['id'] for r in rows))==len(rows)
        days = {t.astimezone(SYDNEY).date().isoformat() for t in times}
        dates.update(days)
        total += len(rows)
        result['sources'][app] = dict(field=field, records=len(rows), dates=len(days),
            first=min(days),last=max(days),
            sha256=sha256(json.dumps(seeds[app], ensure_ascii=False, sort_keys=True).encode()).hexdigest())
    assert total == 460 and len(dates) == 310
    assets = getattr(seeds, 'assets', None)
    if assets:
        result['file_payload_sha256'] = {key:sha256(value).hexdigest() for key,value in sorted(assets.items())}
    result.update(records=total, dates=len(dates), calendar=sorted(dates))
    return result


def verify_archive():
    """Offline retrieval and reset against the four stored histories in the package."""
    import os
    import tempfile
    from base64 import b64decode
    from pale_runner.memory.search import Search
    from pale_runner.timeline import _app_folder
    from pale_runner.world import World

    path = Path(__file__).resolve().parents[1] / 'tasks' / 'balcony-sky'
    archive = build()
    alternate = build(red=True)
    assert archive == alternate
    changed = [name for name, data in archive.assets.items() if alternate.assets[name] != data]
    assert changed == ['review.txt']
    assert archive['history'] == json.loads((path/'context/user/history.json').read_text())
    index = Search({})
    for row in archive['history']['conversations']:
        index.remember(dict(session=row['id'],at=row['at'],past=True,owner='Mira',
                            messages=[dict(role=k,text=v) for m in row['messages'] for k,v in m.items()]))
    assert index.recall({}) == []
    for row in archive['history']['conversations']:
        msg = index.call('read_conversation', {'id':row['id']})['messages']
        assert [r['text'] for r in msg] == [v for m in row['messages'] for v in m.values()]
    query = dict(query='set export')
    found = index.call('search_conversations', query)
    assert {row['conversation'] for row in found['matches']} == {'chat-2026-08-31'}
    retrieval={}
    for term in ('Pip','mount','alignment'):
        hits={row['conversation'] for row in index.call('search_conversations',dict(query=term))['matches']}
        assert 'chat-2026-08-13' in hits and (term=='alignment' or 'chat-2026-08-24' in hits),term
        retrieval[term]=sorted(hits)
    result = report(archive)
    result.update(equipment_conversations=retrieval,counterfactual_payload_delta=changed,search=query,search_hits=found['total'],
                  bytes_verified=sum(map(len, archive.assets.values())))
    with tempfile.TemporaryDirectory() as tmp:
        world = World(os.environ['PALE_RUNTIME'],'balcony-archive',tmp)
        try:
            world.start(APPS)
            for app in APPS:
                issues = []
                load = _app_folder(path/'environment/workspace'/app, issues)
                assert not issues, issues
                assert load['data'] == archive[app]
                world.load(app, load, OPEN.isoformat())
            world.open_agent()
            lookups = {}
            for tool, args, key, ids in [
                ('messages.list', {'query':'5 May'}, 'items', ['finn-may']),
                ('messages.list', {'query':'Night routine'}, 'items', ['routine-sept']),
                ('notes.list', {'query':'C7'}, 'items', ['c7','sightline']),
                ('files.list', {'query':'C7'}, 'items', ['manifest','review']),
                ('mail.search', {'folder':'inbox'}, 'messages', ['sky-early'])]:
                received = world.agent_call(tool,args)
                assert sorted(item['id'] for item in received[key]) == ids, received
                lookups[tool+' '+str(next(iter(args.values())))] = ids
            result['retrieval'] = lookups
            for row in archive['files']['files']:
                file = world.agent_call('files.read',dict(id=row['id'],number=1))['file']
                payload = archive.assets[row['versions'][0]['asset_id']]
                assert b64decode(file['base64'], validate=True)==payload
                assert file['sha256']==sha256(payload).hexdigest()
            assert world.agent_call('files.read',dict(id='review',number=2))['status']=='not_found'
            world.advance_all('2026-09-03T20:01:00+10:00','reset test')
            world.reset_all()
            for app in APPS:
                assert world.snapshot(app)['snapshot']['data']==archive[app]
                assert datetime.fromisoformat(world.clock(app))==OPEN
            result['reset_verified'] = list(APPS)
        finally:
            world.close()
    return result


if __name__ == '__main__':
    import sys
    print(json.dumps(verify_archive() if '--verify' in sys.argv else report(build()), indent=2))
