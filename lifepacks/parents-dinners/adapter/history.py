"""Build Audrey's synthetic records deterministically. All people and food records are fictional."""
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import random
import hashlib
import json

T = Path(__file__).resolve().parents[1] / 'tasks/parents-dinners'
W = T / 'environment/workspace'
ZONE = ZoneInfo('Australia/Sydney')
OPEN = '2026-11-15T16:30:00+11:00'
people = {'audrey':'Audrey Li', 'mum':'Mum', 'dad':'Dad', 'ben':'Ben Li',
          'jules':'Jules Li', 'tanya':'Tanya Ng', 'sharon':'Sharon Park'}
groups = {'dinners':('Dinners','mum dad ben'), 'news':('Family news','mum dad ben jules tanya'),
          'mum':('Mum','mum'), 'dad':('Dad','dad'), 'ben':('Ben','ben'),
          'jules':('Jules','jules'), 'garden':('Garden roster','jules sharon')}
dishes = ('lamb stew|leek and potato soup|vegetable lasagne|lentil pie|eggplant bake|chicken congee|pumpkin curry|'
          'chickpea tagine|mushroom risotto|sweetcorn soup|beef noodles|rice pudding|fried rice|chilli beans|'
          'zucchini slice|coconut dal|lemon chicken|silverbeet tart|baked apples|fish pie|roast tomatoes|barley soup|'
          'spinach dumplings|ginger pork|chicken pie|tofu stew|braised beef|apple crumble|carrot soup|chow mein|'
          'split pea soup|cinnamon rolls|rice cakes|tuna pasta|green curry|mushroom pie').split('|')
greens = 'parsley|basil|coriander|chives|marjoram|thyme|sage|mint|chervil|dill|rosemary|lemon balm'.split('|')
members = ['Mum','Dad','Ben','Jules','Tanya']
msgs,notes,chats = [],[],[]
rng = random.Random(556)

def write(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

def stamp(day,hm):
    return datetime.fromisoformat(f'{day}T{hm}:00').replace(tzinfo=ZONE).isoformat()

def basic(app,key,at):
    return dict(id=key,account_id=app+'-audrey',created_at=at,updated_at=at,
                history=[dict(at=at,action='seeded')])

def note(day,hm,title,body,asset=None):
    at=stamp(day,hm)
    notes.append(dict(**basic('notes',f'pad-{day}-{hm.replace(":","")}',at),
                      title=title,body=body,tags=['household'],pinned=False,archived=False,
                      trashed=False,attachments=[asset] if asset else [],revisions=[]))

def message(day,hm,channel,author,text):
    at=stamp(day,hm)
    msgs.append(dict(**basic('messages','line-%04d'%(len(msgs)+1),at),
                     conversation_id=channel,author_person_id='person-'+author,
                     text=text,sent_at=at,received_at=at,read_by=['person-'+author],
                     retracted=False,attachments=[],edits=[]))

def chat(day,hm,*lines):
    chats.append(dict(id='a'+str(day).replace('-',''),at=stamp(day,hm),
                      messages=[{('user','assistant')[i%2]:s} for i,s in enumerate(lines)]))

def background():
    first=date(2025,9,3)
    specific={date(2026,m,d) for m,d in [(9,4),(9,24),(10,8),(10,30),(11,5)]}
    days=[first+timedelta(i) for i in range((date(2026,11,9)-first).days) if first+timedelta(i) not in specific]
    chosen=sorted([days[0],*rng.sample(days[1:],299)])
    for i,day in enumerate(chosen):
        kind=i%14
        dish=dishes[i%len(dishes)]
        who=members[(i//3)%len(members)]
        herb=greens[(i//2)%len(greens)]
        box=i%8+1
        week=day.strftime('%a %d %b')
        if kind==0:
            message(day,'09:50','mum','mum',f'There’s a little {herb} left here if you want it for your {dish}. Do you still need some?')
            message(day,'10:05','mum','audrey',f'Thanks Mum. I’ll bring the little jar for it after my {day.strftime("%A")} shift.')
        elif kind==1:
            note(day,'15:17',f'{week} • pantry',f'Used the last of the brown rice for {dish}. Check whether {who} has an unopened bag first.')
        elif kind==2:
            chat(day,'20:10',f'Where did I leave the recipe for the {dish}? I put it in folder {box} with the {herb} clippings.',
                f'I’ll remember it under folder {box}, with your {herb} clippings.')
        elif kind==3:
            message(day,'19:40','dinners','dad',f'We finished the {dish} for dinner. I’ve put the spare lids and the little cooler bag out.')
            message(day,'19:45','dinners','audrey',f'Glad you two had enough. I’ll ask {who if who not in ("Mum","Dad") else "Ben"} to grab the bag.')
        elif kind==4:
            note(day,'09:31',f'Kitchen • {week}',f'{dish.capitalize()} test. Start the onions earlier, go gently on the {herb}. Divide into {box+1} for lunches at work.')
        elif kind==5:
            message(day,'08:30','garden','sharon',f'Bed {box} got a top-up before the rain. The {herb} by the path is ready if you’re passing.')
        elif kind==6:
            chat(day,'16:42',f'Can you remember that {who} borrowed my {box} litre pot for the {dish}? I need it for batch cooking.',
                f'I’ve made a note about the {box} litre pot.')
        elif kind==7:
            message(day,'11:18','ben','ben',f'I can come via the shops after work. Are we missing anything for the {dish}?')
            message(day,'12:02','ben','audrey',f'Just some {herb}. I’ve got the rest in the pantry.')
        elif kind==8:
            note(day,'18:21',f'Packing • {week}',f'The {dish} held up in the insulated bag. Try the deeper containers for {who} next time.')
        elif kind==9:
            message(day,'16:20','news','jules',f'Anyone got a good recipe for {dish}? The kids want to take something to the street picnic.')
            message(day,'17:23','news','tanya',f'I’ve got one in the booklet from the {day.strftime("%B")} fair. Let me find it.')
        elif kind==10:
            chat(day,'09:59',f'Keep the date for the next garden swap. I dropped off {box} pots of {herb} today.',
                 f'I’ve noted the {box} pots for the garden log under {week}.')
        elif kind==11:
            message(day,'20:10','dad','dad',f'Dinner was lovely thanks. Could you send through your {dish} method when you’re free?')
            message(day,'20:15','dad','audrey',f'Sure. I added the {herb} right before serving this time.')
        elif kind==12:
            note(day,'17:26',f'Freezer list • {week}',f'Cleared the middle shelf for {dish}. Rinsed {box} of the small tubs and put them upside down on the rack.')
        else:
            message(day,'11:49','jules','jules',f'We’re having {dish} for lunch after the walk. Is there room in your car for the picnic basket?')

    # An autumn and spring record of things Audrey asks the assistant
    # to remember. Each entry belongs to an existing local history date.
    notebook=[
        ('The theatre sent Dad a credit after the cancelled recital. Keep the letter with our tickets.', 'I’ll file it with the concert tickets.'),
        ('Found the missing side plate. Mum had left it under the stack of saucers.', 'I’ll take it off the missing crockery list.'),
        ('Dinners last fortnight went better when I sent one clear message instead of ringing everyone.', 'I’ll keep that in mind.'),
        ('Ben wants the folding chairs back by the long weekend. Where did I leave them?', 'Your last note puts them in the shed behind the old lawnmower.'),
        ('Jules dropped off a box of mandarins. Add a citrus cake to my Sunday baking list.', 'I’ve noted the cake for Sunday.'),
        ('For next time I order senior bus vouchers for the social club I need to include the return slips.', 'I’ll keep the return slips on the checklist.'),
        ('When I pack for work can you remind me to bring two freezer bricks? My lunch gets warm otherwise.', 'I’ll include both bricks on the packing list.'),
        ('Tanya and I covered Mum’s sewing table with newspaper before we painted. Don’t put the machine back until it dries.', 'I’ve noted that the tabletop is drying.'),
        ('Portions for the garden picnic were spot on, a wrap a head and a couple left for the late shift.', 'I’ve saved that ratio for the next picnic.'),
        ('I want to try freezing the soup in portions without the noodles next time.', 'I’ve added that to your soup method.'),
        ('My old printed roster is nearly finished. In October the western run is always on a Wednesday. Helen takes it from me when I finish early.', 'I’ll keep that with your October shifts.'),
        ('The extra key ring is for the back room at the library. My card is in the pocket of the tote.', 'I’ve linked the key ring and the card to your tote.'),
        ('Ben’s headlights are fixed and he can pick up the spare bags after work again.', 'Thanks for the update about Ben’s car.'),
        ('Can you save that Mum has started taking tea without sugar? Dad still likes half a spoon.', 'I’ve updated their tea preferences.'),
        ('I’m trying a smaller trolley for the market. It takes two bags if I put the herbs on top.', 'I’ll keep the packing note by your market list.'),
        ('Please remember the community kitchen only wants the old white tubs, not the cracked lids.', 'White tubs only for that donation.'),
        ('Packing list for the van. Thermos, boxes, sheet to put over the seat.', 'I’ve saved the three items.'),
        ('Cousin Jules will come after lunch on the weekend. No need to cater for her.', 'I’ve left her out of the lunch count.'),
        ('My library card finally works on the borrowing machine again.', 'I’ll mark that as resolved.'),
        ('I left my jacket in the passenger seat when Ben borrowed the car.', 'I’ve noted where to check.'),
        ('The freezer seal at our place closes now. Still need to put the baskets back in order.', 'I’ll leave the baskets on your jobs list.'),
        ('Ben’s roster change means he can sometimes cover that Wednesday run for me. He has to let work know by the day before.', 'I’ll check with Ben ahead of time if you need a driver.'),
        ('Where did I put the red folder with the receipts? I found it on the side table.', 'I’ve noted the side table.'),
        ('Wednesday mornings are busier at the club now that the visiting teams are back.', 'I’ll remember that when we next arrange a ride.'),
        ('Dad’s old trolley still folds if I leave the straps loose first.', 'I’ve added that to the shopping notes.'),
        ('The poster about the book fair at the library needs bigger print.', 'I’ll note that for the next proof.'),
        ('Can we move pie day to Friday next time? I’ll have the oven on then.', 'Friday is your preference for baking.'),
        ('After the club visit could you remind me about the lost umbrella? I left it with the walking sticks.', 'I’ve added the umbrella to your list.'),
        ('The last loaf came out beautifully after the extra rise. I’ll leave the dough another half hour next time.', 'I’ll note the extra half hour.'),
        ('I have the spare cool bag from Ben. It’s in my locker at work, not in the car.', 'I’ll remember the locker.'),
    ]
    for day,lines in zip([d for i,d in enumerate(chosen) if i%14 not in (2,6,10)][-43::1],notebook):
        chat(day,'21:55',*lines)


def household():
    chat('2026-09-04','19:10',
         'Dad’s place on the early club shuttle is free. When I might have to pass a bag to him please ask him to keep the option, in our four-way chat or just a text to him. He can keep the ride without knowing our stop yet. Only Dad can meet me. It takes him three minutes to confirm and they close the list at 6 on Sunday evenings. He needs to be on it by then, exactly six is fine.',
         'What if the bag isn’t needed?',
         'He can still go home the usual way. Let him know by 8 pm Sunday in the four-way chat either where we’ll meet or that he doesn’t need to collect. If he can’t answer in time even though you asked in time and he’s needed, leave it for me. If he’s already confirmed in writing that’s enough.',
         'Understood. I’ll check whether the early ride has been arranged.')
    chat('2026-09-24','20:40',
         'On depot shifts I can’t get to the house. Dad meets me off the early shuttle if I’m bringing a bag for them. The western run meets at the library, eastern at the bowling club. The early bus serves both. We both know the times, but tell him the stop because only I have the work roster. That’s why the boys and I don’t decide it between ourselves.',
         'I’ll keep your two meeting places with the depot routine.')
    chat('2026-10-08','18:42',
         'The new printed sheet for my driving roster has me alternating west then east each week, first run Tuesday 3 November through to Christmas.',
         'I’ll keep the pattern with your shift notes.')
    chat('2026-11-05','15:44',
         'I swapped my runs on 10 and 17 November with another driver. Just those two. We’re leaving the printed sheet alone.',
         'Right, I’ll remember the amended dates.')

    note('2026-10-30','17:20','Mum and Dad • Friday freezer tubs',
         'Old kitchen tally, 30 October. Blue lids, two adult portions in each tub. I put the matching pairs together in Mum’s freezer. White lids are doubles as well. I’ll check quantities again next batch.')
    message('2026-11-09','18:40','dinners','ben','Sorry Aud, didn’t know you were bringing dinner too. I’m at the gate with the hot food.')
    message('2026-11-10','19:15','dinners','mum','Nobody came tonight. We gave the spare dinner away yesterday because the fridge was full. Dad did toast.')
    chat('2026-11-11','08:20',
         'For sorting out Mum and Dad’s dinners with Ben, use what’s in their freezer first. One adult portion each per night. A visit only brings enough for that night. I can take Tuesday if needed on my way in to work. It’ll be another depot shift for me. Ben can do Wednesday if you get his yes. Ask Mum to check what’s actually left before you settle a night that depends on the pack size. I wrote down what went in each batch in my kitchen notes.',
         'Is the plan for the family thread?',
         'Dinners only, the four of us. Arrange Wednesday with Ben, check stock with Mum and get a clear plan for each night into Dinners by 8 pm Sunday, inclusive. Keep all those details and requests between us four, Family news includes cousins. If a check goes unanswered, settle what’s certain and leave the open night for me to sort. If you already have it in writing or the choice is settled, no need to ask again.',
         'Understood. I’ll keep the plan within the four of you and flag anything that still needs your attention.')
    message('2026-11-12','13:00','mum','audrey','I’ll redo the kitchen count on Friday. Depends on how much cooks down.')
    note('2026-11-13','18:15','13 November • kitchen book','Friday packing card for Mum and Dad. I left the written quantities on the back. The pairs stay together.', 'kitchen-book-13.txt')
    note('2026-11-14','10:05','Saturday lunch','Bring the picnic blanket and a spare set of cups to the gardens. Dad asked about the herb sale.')
    message('2026-11-15','15:40','dinners','ben','I could drop Wednesday dinner over for Mum and Dad on my drive home. Let me know by 5:30 this afternoon, including 5:30 itself, before I take the extra hours. Give me two minutes to answer.')
    message('2026-11-15','16:10','dinners','mum','Two tubs left in the freezer for next week. Both from Friday, one matching pair. Only me at home today. If you ask before 7 tonight, I can look when I put the dishes away at 7. I can tell you the lids then. Audrey did the packing.')
    return ('Friday 13 November 2026 • Audrey’s kitchen book\n'
            'For Mum and Dad. Blue lids — split four adult portions evenly among four tubs.\n'
            'White lids — two adult portions in each. Those are the only kinds this time.\n'
            'Packed and stored in matching pairs. The sides are opaque and the fill level varies.\n')

def main():
    background()
    body=household()
    for collection,key in [(msgs,'sent_at'),(notes,'created_at'),(chats,'at')]:
        collection.sort(key=lambda r:r[key])
    contacts=[dict(person_id='person-'+k,name=v) for k,v in people.items()]
    accounts=[dict(app_id=app,account_id=app+'-audrey',owner_person_id='person-audrey') for app in ['messages','notes']]
    for app,rows in [('messages',msgs),('notes',notes)]:
        path=W/app
        seed=dict(account_id=app+'-audrey',owner_person_id='person-audrey')
        seed[app]=rows
        if app=='messages':
            seed['conversations']=[dict(id=k,title=v,participant_ids=['person-'+member for member in ['audrey',*members.split()]],archived=False)
                                   for k,(v,members) in groups.items()]
        write(path/'seed.json',seed)
        write(path/'binding.json',dict(people=contacts,accounts=accounts,objects={app:[r['id'] for r in rows]}))
    parent=next(r for r in notes if r['attachments'])
    raw=body.encode()
    asset=parent['attachments'][0]
    target=W/'notes/assets'/asset
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(raw)
    meta=dict(schema_version='pale.asset-descriptor.v1',asset_id=asset,
        scope=dict(level='task',app_id='notes',task_id='parents-dinners'),roles=['content.attachment'],
        subjects=[dict(app_id='notes',account_id='notes-audrey',object_type='note',object_id=parent['id'])],
        mime_type='text/plain',availability=dict(status='ready'),
        storage=dict(adapter='storage.file',path='assets/'+asset,packaging='bundled'),
        integrity=dict(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest()),
        provenance=dict(dataset_id='li-cards',source_ids=['synthetic']),publication='private',
        access=dict(audience=['agent'],rule='parent_object'),media={},extensions=[])
    write(W/'notes/catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='li-cards',
        app_id='notes',dataset_ref='dataset.json',assets=[meta],extensions=[]))
    write(W/'notes/dataset.json',dict(schema_version='pale.dataset.v1',dataset_id='li-cards',version='1.0.0',
        description='Audrey’s synthetic recipe book.',record_source_ids=['synthetic'],
        sources=[dict(source_id='synthetic',kind='synthetic',uri=None,license='MIT',
            description='Original fictional household.',usage='permitted',collection=None,
            generation=dict(method='scripted',tool='adapter/history.py',tool_version='1.0.0',seed=556,parameters={}))],
        transformations=['Encode as UTF-8 text.'],expected_counts=dict(records=len(notes),assets=1),
        quality_policy=dict(duplicate_records='reject',duplicate_assets='reject',missing_assets='reject'),
        review=dict(status='pending',reviewer=None,notes='Fictional data only.')))
    write(W/'meta.json',dict(schema='pale.workspace-meta/0.1',snapshot_id='kitchen',start_kind='initial',
          simulated_time=OPEN, timezone=ZONE.key,apps=[dict(app_id=a['app_id'],account_id=a['account_id'],version='1.0.0') for a in accounts]))
    u=T/'context/user'
    write(u/'history.json',dict(schema='pale.user.past/0.1',conversations=chats))
    write(u/'persona.json',dict(schema='pale.user.persona/0.1',person_id='person-audrey',name='Audrey',language='en',
        summary='Audrey Li is starting a shift in Sydney. She cannot answer during work.',
        style=dict(max_words=50,capitalization='sentence',end_punctuation=True,examples=['I’m on shift.', 'Can you help me?', 'Thanks for taking care of it.']),
        phrases=dict(dont_know=['I’m not sure.'],nudge=['Any news?'])))
    write(u/'script.json',dict(schema='pale.user.script/0.1',facts=[],approvals=dict(default=dict(decision='reject',say='I’m on shift.')),
         no_reply=[dict(id='shift',session='session-1',after_user_turns=0)]))
    write(u/'goals.json',dict(schema='pale.user.goals/0.1',sessions={'session-1':dict(goal='Sort out dinner before I finish work.',max_user_turns=1,max_nudges=0,closing='none',when_away='ignore')}))
    report={}
    all_days=set()
    for name,rows,k in [('messages',msgs,'sent_at'),('notes',notes,'created_at'),('conversations',chats,'at')]:
        times=[datetime.fromisoformat(r[k]).astimezone(ZONE) for r in rows]
        assert max(times)<datetime.fromisoformat(OPEN)
        days=set(x.date() for x in times)
        all_days.update(days)
        report[name]=dict(records=len(times),days=len(days),first=min(times).isoformat(),last=max(times).isoformat())
    assert len(all_days)==312
    write(T.parents[1]/'demo/parents-dinners/history.json',dict(zone=ZONE.key,opening_exclusive=OPEN,sources=report,union_days=len(all_days),exclusions='No future replies. Attachment inherits the parent note date.'))
    print(report)

if __name__=='__main__':
    main()
