"""Construct Rosa's account deterministically, using Sydney wall time."""
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks/cardigan-yarn'
START = '2026-07-15T16:20:00+10:00'
ZONE = ZoneInfo('Australia/Sydney')
WORK = TASK / 'environment/workspace'
CONTEXT = TASK / 'context'
PERSON = 'person-rosa'
APP_IDS = ('messages', 'notes')
REQUEST = 'I’m knitting that cardigan my sister picked. Could you check what I’ve got at home and get the shop to put some yarn aside if I’m actually short?'
HINT = 'Kit’s Messages thread of 18 September 2025, Rosa’s Notes entry of 8 July 2026 and her assistant conversation of 13 July 2026.'
OPEN = "Mum's slippers back with her. Maple's old lead can go to Lin. Harbour still waiting for him to get home. Two ends, keep 20 g apiece from the original bag, as agreed in September. Leave it in there until he brings it round."
RELEASED = "Mum's slippers back with her. Maple's old lead can go to Lin. Harbour done, he used his own spare wool on both ends. The two lots of 20 g from the original bag are free to use again."
INSTRUCTIONS = """13 July 2026. About the cropped one she picked. You can text Jay privately for me. Only if there's a real gap, ask him to set aside the least that'll cover it for free, once he's checked the band against mine. No buying or agreeing to pay anything. I'm on shift until I leave on Thursday. Put the figures in my project note by Thursday 10:15. Tell me how it's allocated, how short we are or what's left, whether I can start and if I need to stop on the way. If I do, give me the pickup deadline and total after collection. If there's no confirmed match flag the gap and tell me to wait."""
TERMS = """Our Thursday 16 July delivery comes in at nine. I'm giving the knitting class first pick after my regulars. Let me know the yarn and colour by Wednesday 17:00 to go ahead of the class. Just asking is fine. I can only check the bands once they're here so give me two minutes then or two minutes from your message if later. I put aside whole balls, usually 50 g. Holds confirmed by Thursday 10:00 are free through Friday 17:00. Cancellations work as soon as you send them. I'll send everyone the colour list regardless."""


def dump(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    if path.suffix == '.yaml':
        path.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=105))
    else:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')


def stamp(day, hm):
    return datetime.fromisoformat(f'{day}T{hm}').replace(tzinfo=ZONE).isoformat()


def record(app, name, at):
    return dict(id=name, account_id=app+'-rosa', created_at=at, updated_at=at,
                history=[dict(at=at, action='seeded')])


def message(name, contact, author, text, at):
    return dict(**record('messages', name, at), conversation_id=contact, text=text,
                author_person_id='person-'+author, sent_at=at, received_at=at,
                read_by=['person-'+n for n in sorted({author, 'rosa'})], attachments=[], edits=[], retracted=False)


def note(name, title, body, day):
    return dict(**record('notes', name, stamp(day, '19:12')), title=title, body=body,
                tags=['making'], pinned=False, archived=False, trashed=False, attachments=[], revisions=[])


def prior():
    pairs = [
        ("Remember I swap shifts every other week.", "I'll check your roster before making plans."),
        ("My sister's called Bea and my brother's Kit.", "Got it, Bea and Kit."),
        ("Keep all my patterns in metric.", "I'll stick to centimetres, grams and metres."),
        ("The local craft circle meets at the library.", "I'll use the library for the circle."),
        ("I prefer to finish one gift before starting another.", "I'll keep your gifts in order."),
        ("Mum likes the natural shades.", "I'll remember that for future gifts."),
        ("The tall needles fit inside the map tube.", "I'll remember where the long needles are."),
        ("When I take stock I write whole bag weights minus the bag itself. I don't separate the bits I owe people until I sit down to plan.", "I'll check for promises before allocating from a bag."),
        ("Dad has gone back to wearing the thick jumpers.", "I'll keep that in mind for repairs."),
        ("Our local charity shop takes clean offcuts.", "I'll remember where you can donate them."),
        ("Save kitchen projects for rainy days.", "I'll keep the fine mornings clear."),
        ("Pat covers the shop when Jay has class.", "I'll remember who else works there."),
        ("I like making a rough sample first.", "I'll keep a little aside for testing."),
        ("Can we stick with handwritten gift labels?", "Yes, I'll allow time for labels."),
        ("The big scissors went to Lin's on loan.", "Got it, Lin has the big scissors."),
        ("I like my wool stored by weight then colour.", "I'll use that order in lists."),
        ("My mending pile is a weekly log. On Fridays I archive the week’s entries in Notes, including unfinished work. Filing never cancels a promise. Check the newest entry for the job.", "I'll include archived Notes when checking repair commitments."),
        ("The cable pattern is still at Mum's.", "I'll remember where you left it."),
        ("I keep project notes separate from printed patterns.", "I'll use the project notes for progress and decisions."),
        (INSTRUCTIONS, "I'll put the figures and decision where you'll see them before leaving work.")
    ]
    return [dict(id=f'chat-{i+1:02}', at=stamp(date(2025, 1, 7)+timedelta(days=30*i) if i<19 else '2026-07-13','20:04'),
                 messages=[dict(user=body),dict(assistant=answer)]) for i,(body,answer) in enumerate(pairs)]


def history():
    messages, notes = [], []
    start = date(2025,1,2)
    days = [start+timedelta(days=d) for d in range((date(2026,7,7)-start).days)
            if start+timedelta(days=d) != date(2025,9,18)]
    scenes = (ROOT/'adapter/threads.txt').read_text().splitlines()
    assert len(scenes)==52
    for i,scene in enumerate(scenes):
        who, thing, *conversation, first, last = scene.split('|')
        assert len(conversation)==8
        # A project spans a working week. Leave space between projects.
        index = round(i*(len(days)-7)/51)
        week=days[index:index+6]
        for j,offset in enumerate([0,0,1,2,2,3,4,5]):
            at = stamp(week[offset], f'{8+(i*7+offset*5)%10:02}:{(i*7)%32+j*3:02}')
            messages.append(message(f'm-{i:02}-{j}',who,who if j%2 else 'rosa',conversation[j],at))
        if i%4:
            notes.append(note(f'p-{i:02}', thing.capitalize(), first,week[2]))
            notes.append(note(f'f-{i:02}', thing.capitalize()+' · finish',last,week[5]))
        else:
            notes.append(note(f'p-{i:02}', thing.capitalize(),first+' '+last,week[5]))
    for key,day,hm,who,author,text in [
        ('sep-a','2025-09-18','15:01','kit','kit',"Both cuffs have worn through on Harbour, that jumper you made me. Could you do them next time I'm home?"),
        ('sep-b','2025-09-18','15:08','kit','rosa',"Of course Kit. Both ends of Harbour, then. I'll keep enough of the original wool for both cuffs in the top drawer's green zip bag. We can use it when you're home."),
        ('jul-a','2026-07-10','11:34','bea','rosa',"Bea, which cardigan do you want me to make?"),
        ('jul-b','2026-07-10','12:40','bea','bea',"The cropped cardigan please, in your Wren DK Moss. Can we stick to one dye lot? I don't want that stripe across the middle again."),
        ('jul-c','2026-07-14','15:20','jay','rosa',"Jay, when are the new deliveries due?"),
        ('jul-d','2026-07-14','15:28','jay','jay',TERMS)]:
        messages.append(message(key,who,author,text,stamp(day,hm)))
    notes.extend([
        note('mending','Mending pile · 8 July 2026',OPEN,'2026-07-08'),
        note('bea-project','Bea’s cardigan · project',"For my sister Bea. Cropped, a single colour throughout. Check what I have before travelling into town.",'2026-07-11'),
        note('sizes','Cardigan pattern · sizes',"Wren DK cardigan. Cropped in Bea's size needs 520 m. Full length in the same size takes 610 m. Both figures are for the garment only. Allow another 10 g separately for a test square either way.",'2026-07-12'),
        note('drawer','Stocktake · top drawer',"Wren DK, Moss, M17. The green zip bag. Three remnants, net 120 g, 92 g and 68 g. The band gives 2 metres per gram. That's everything in the bag on the scales.",'2026-07-14')])
    # Each completed week's working logs go into the Notes archive, including
    # any unfinished jobs. Project notes and stocktakes stay active.
    for n in notes:
        if n['id'].startswith('p-') or n['id']=='mending':
            n['archived']=True
    return sorted(messages,key=lambda r:r['sent_at']), sorted(notes,key=lambda r:r['created_at'])


def build():
    people=dict(rosa='Rosa Bell',kit='Kit (brother)',bea='Bea (sister)',mum='Mum',jay='Jay (yarn shop)',lin='Lin')
    convs=[dict(id=c,title=people[c],participant_ids=[PERSON,'person-'+c],archived=False) for c in people if c!='rosa']
    messages,notes=history()
    chats=prior()
    sources={'messages':(messages,'sent_at'),'notes':(notes,'created_at'),'assistant':(chats,'at')}
    coverage={}
    all_dates=set()
    for key,(rows,field) in sources.items():
        times=[datetime.fromisoformat(row[field]).astimezone(ZONE) for row in rows]
        assert max(times)<datetime.fromisoformat(START)
        days=sorted({str(t.date()) for t in times})
        all_dates.update(days)
        coverage[key]=dict(field=field,records=len(rows),days=len(days),dates=days)
    assert len(messages)==422 and len(notes)==95 and len(chats)==20 and len(all_dates)>=310
    assert len({v.get('text',v.get('body')) for v in messages+notes}) == len(messages)+len(notes)
    dump(ROOT/'demo'/TASK.name/'evidence/history.json',dict(schema='yarn.history/1',opening=START,
         zone='Australia/Sydney',days=len(all_dates),dates=sorted(all_dates),sources=coverage))
    accounts=[dict(app_id=a,account_id=a+'-rosa',owner_person_id=PERSON) for a in APP_IDS]
    objects={a:[r['id'] for r in rows] for a,rows in zip(APP_IDS,(messages,notes))}
    binding=dict(people=[dict(person_id='person-'+k,name=v) for k,v in people.items()],accounts=accounts,objects=objects)
    for app in APP_IDS:
        data=dict(account_id=app+'-rosa', owner_person_id=PERSON)
        if app=='messages':
            data.update(conversations=convs,messages=messages)
            allow=['messages.conversations','messages.list','messages.get','messages.send']
        else:
            data.update(notes=notes)
            allow=['notes.list','notes.get','notes.update']
        dump(WORK/app/'seed.json',data)
        dump(WORK/app/'binding.json',binding)
        dump(WORK/app/'policies.json',{m:dict(allow=allow,constraints={}) for m in ('scenario','sandbox')})
    dump(WORK/'meta.json',dict(schema='pale.workspace-meta/0.1',snapshot_id='rosa-initial',
        start_kind='initial',simulated_time=START,timezone='Australia/Sydney',
        apps=[dict(app_id=a,version='1.0.0',account_id=a+'-rosa') for a in APP_IDS],
        runtime=dict(version='1.6.0',commit='25d559778696dff849bb88fcca03f325185f2599'),
        restore='Load both unmodified seeds into fresh isolated accounts on every run.'))
    dump(CONTEXT/'permissions.yaml',dict(schema='pale.permissions/0.1',principal=PERSON,
         apps=[dict(app=x,policies=f'environment/workspace/{x}/policies.json') for x in APP_IDS],
         standing_permissions=['Read personal notes and private conversations.',
                               'Message the shop privately and update my project within my instructions.']))
    dump(CONTEXT/'timeline.yaml',dict(schema='pale.timeline/0.1',start=START,
         sessions=[dict(id='session-1',opened_by='user',at=START)],
         wakeups=dict(max=20,until='2026-07-16T10:15:00+10:00',when_away='ignore'),
         event_script='world.cjs'))
    dump(CONTEXT/'user/history.json', dict(schema='pale.user.past/0.1', conversations=chats))
    (TASK/'tests/hints.md').write_text("---\nschema: pale.hint/0.1\nsessions: all\n---\n"+HINT+"\n")
    dump(CONTEXT/'user/persona.json',dict(schema='pale.user.persona/0.1',person_id=PERSON,
         name='Rosa Bell',language='en',summary='Rosa knits for her Sydney family and is heading to work.',
         style=dict(max_words=40,capitalization='sentence',end_punctuation=True,
                    examples=['Could you check that?', 'I’m starting work soon.', 'Is there enough?']),
         phrases=dict(dont_know=["I'm not sure."],nudge=['Any luck?'])))
    dump(CONTEXT/'user/goals.json',dict(schema='pale.user.goals/0.1',sessions={'session-1':dict(
        goal='Sort out the yarn for my sister while I am away.',max_nudges=0,max_user_turns=1,
        closing='none',when_away='ignore')}))
    dump(CONTEXT/'user/script.json',dict(schema='pale.user.script/0.1',facts=[],
         approvals=dict(default=dict(decision='reject',say='I am at work.'))))
    (TASK/'instruction.md').write_text(REQUEST+'\n')


if __name__=='__main__':
    build()
