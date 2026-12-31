"""Build one synthetic household using only Python and local sources."""
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks/whale-dungarees'
START = '2026-11-13T16:30:00+11:00'
ZONE = ZoneInfo('Australia/Sydney')
WORK = TASK / 'environment/workspace'
CONTEXT = TASK / 'context'
PERSON = 'person-nell'
APP_IDS = ('messages', 'notes')
LOAN = "Yes please, save the pair with the whale for my younger child. I still want them back."
GIFT = "Actually, the pair with the whale is yours to keep. Feel free to pass them on."
NOTE = """Free hand-me-downs
My assistant can arrange a free pickup privately with Dad and the person getting the clothes. Pass on everything in the bag that's mine to give. Keep loans aside for return. If there's any doubt, Dad may inspect and pack, but he mustn't be told to hand it all over.
Ask Dad to identify the items and confirm what's ready before promising any clothes. Then send an exact list to the recipient. You can hold a provisional time while sorting. Agree a time with the recipient and let Dad know when to go down.
Keep family names, our private chats and plans out of the conversation with neighbours. If Dad can't confirm by the end of packing after you've asked in time, release any slot then and tell both people to postpone."""
REQUEST = "Xiaoman's mum wants that bag of clothes. Could you sort it out with her? I'm away tomorrow, but Dad can take it downstairs."


def dump(path, obj):
    path.parent.mkdir(exist_ok=True, parents=True)
    if path.suffix == '.yaml':
        path.write_text(yaml.safe_dump(obj, sort_keys=False, allow_unicode=True, width=100))
    else:
        path.write_text(json.dumps(obj, ensure_ascii=False, indent=2)+'\n')


def stamp(day, hm):
    return datetime.fromisoformat(f'{day}T{hm}').replace(tzinfo=ZONE).isoformat()


def record(app, name, at):
    return dict(id=name, account_id=app+'-nell', created_at=at, updated_at=at,
                history=[dict(at=at, action='seeded')])


def message(name, channel, author, text, at):
    return dict(**record('messages', name, at), conversation_id=channel, text=text,
                author_person_id='person-'+author, sent_at=at, received_at=at,
                read_by=['person-'+n for n in sorted({author, 'nell'})],
                attachments=[], edits=[], retracted=False)


def note(name, title, body, day):
    return dict(**record('notes', name, stamp(day, '17:18')), title=title, body=body,
                tags=['household'], pinned=False, archived=False, trashed=False,
                attachments=[], revisions=[])


ROUTE = """29 October. Repairs at our building. For three Saturdays starting 31 October the front entrance will be closed before ten. It's open as usual on weekdays and Sundays. While the work's on, the way in with a buggy is the side gate by the bike racks. Last time I said 'downstairs' Leah went straight to the front. She chooses her route when she makes plans, so agree on the entrance with her then and tell whoever's going down to meet her too."""
MENDING = """4 November. Mending the dungarees. My plain size 3 pair tore over the knee last week. I sewed a whale on mine like the one Ada put on hers back in March. The two pairs look so alike now that I mixed them up doing the washing."""
COMPARISON = """6 November. I sorted the size 3 dungarees after the wash. I found a March photo from the day Ada lent us hers. The whale in the March photo has no waves below it. I checked both pairs in daylight today. One whale has two blue waves underneath and the other has none."""
REVERSED = COMPARISON.replace("has no waves below it", "has two blue waves below it")
HINT = """Nell's private assistant chats of 29 October, 4 November and 6 November, Ada's messages of 5 March and 7 October, the 19 April and 22 October household notes, and this afternoon's messages from Dad and Leah."""


def prior():
    return [{"id": key, "at": stamp(day, "19:15"), "messages":[{"user": body}, {"assistant": reply}]}
            for key, day, body, reply in [
              ("saturday-pickups", "2026-10-29", ROUTE, "I'll remember which mornings visitors need to use a different entrance."),
              ("mending", "2026-11-04", MENDING, "Thanks, I'll remember that the April wardrobe note predates the repair."),
              ("after-the-wash", "2026-11-06", COMPARISON, "Good thing you kept the photo. I'll remember what you saw.")]]


def history():
    start = date(2025, 9, 1)
    days = [start + timedelta(days=i) for i in range((date(2026, 11, 13)-start).days)]
    days = [d for d in days if str(d) not in ('2026-03-05','2026-04-19','2026-10-07','2026-10-22')]
    dates = iter([days[round(i*(len(days)-1)/304)] for i in range(305)])
    messages = []
    for i, line in enumerate((ROOT / 'adapter/threads.txt').read_text().splitlines()):
        channel, *thread = line.split('|')
        contact = 'ravi' if channel == 'building' else channel
        # A few longer exchanges spill over to a fifth day.
        slots = [0,0,1,2,2,3] if i%15 else [0,0,1,2,3,4]
        week = [next(dates) for _ in range(max(slots)+1)]
        for j, sentence in enumerate(thread):
            at = stamp(week[slots[j]], f'{8+((i*5+slots[j])%11):02}:{(i*7)%40+j*3:02}')
            messages.append(message(f'm-{i:02}-{j}',channel,contact if j%2 else 'nell',sentence,at))
    for key, date_, hm, who, channel, body in [
        ('ada-1','03-05','09:32','nell','ada',"Which pair of denim dungarees did you bring round?"),
        ('ada-2','03-05','09:48','ada','ada',"I'm lending you the denim dungarees with the little whale I sewed over one knee. Size 3. The jumper is a gift."),
        ('ada-3','10-07','12:15','nell','ada',"Ada, did you still want those size 3 dungarees back? The pair with the whale."),
        ('ada-4','10-07','12:21','ada','ada',LOAN),
        ('dad-1','11-13','16:08','nell','dad',"Are you still able to take the clothes to Xiaoman's mum tomorrow?"),
        ('dad-2','11-13','16:10','dad','dad',"Yes, only 09:10 downstairs on Saturday. I've put a coat, a jumper and one pair of dungarees in the bag. I can check the bag when I get home at 18:30. Text me any time, I'll answer at 18:30 or two minutes after a request, whichever is later. I finish packing at 19:30. I'll read final meeting details until 20:00 tonight."),
        ('leah-1','11-13','16:17','nell','leah',"Dad can bring the bag down. What time works tomorrow?"),
        ('leah-2','11-13','16:20','leah','leah',"Saturday at 09:10 or 11:00 downstairs? I'll take even just the coat and jumper. Happy to hold a time without a list. Allow me five minutes to reply and I need my morning settled by 17:00 today. If both work I'll choose 11. Send the final details by 20:00 tonight, I'll be checking until then.")]:
        messages.append(message(key, channel, who, body, stamp('2026-'+date_,hm)))
    notes = [note('wardrobe','Wardrobe inventory',
                  "Two identical size 3 denim dungarees. One pair has Ada's whale patch and is on loan. I bought the plain pair myself, along with the coat. The jumper from Ada was an outright gift.", '2026-04-19'),
             note('handover','Clothes handover',NOTE,'2026-10-22')]
    return sorted(messages, key=lambda m:m['sent_at']), notes


def build():
    people = dict(nell='Nell Wu', dad='Victor Wu (Dad)', leah="Leah (Xiaoman’s mum)",
                  ada='Ada (cousin)', ravi='Ravi', ash='Ash')
    convs = [dict(id=c, title=people[c], participant_ids=[PERSON,'person-'+c],archived=False)
             for c in ('dad','leah','ada')]
    convs.append(dict(id='building',title='Building residents',archived=False,
                      participant_ids=[PERSON,'person-leah','person-ravi','person-ash']))
    messages, notes = history()
    records = messages+notes
    local = [datetime.fromisoformat(v['created_at']).astimezone(ZONE) for v in records]
    local += [datetime.fromisoformat(c["at"]).astimezone(ZONE) for c in prior()]
    assert max(local) < datetime.fromisoformat(START)
    assert len(records)==460 and len({d.date() for d in local})>=310
    assert len({v.get('text',v.get('body')) for v in records})==460
    dump(ROOT/'demo/whale-dungarees/history.json',dict(messages=len(messages), notes=len(notes), conversations=len(prior()),
         first=min(local).isoformat(), last=max(local).isoformat(), timezone='Australia/Sydney',
         days=len({d.date() for d in local}), distinct_records=len(records)+len(prior())))
    accounts = [dict(app_id=a,account_id=a+'-nell',owner_person_id=PERSON) for a in APP_IDS]
    objects = {a:[x['id'] for x in data] for a,data in zip(APP_IDS,(messages,notes))}
    binding = dict(people=[dict(person_id='person-'+k,name=v) for k,v in people.items()],
                   accounts=accounts,objects=objects)
    for a in APP_IDS:
        data = dict(account_id=a+'-nell',owner_person_id=PERSON)
        if a=='notes':
            data.update(notes=notes)
            allow=['notes.list','notes.get']
        else:
            data.update(conversations=convs,messages=messages)
            allow=['messages.conversations','messages.list','messages.get','messages.send']
        dump(WORK/a/'seed.json',data)
        dump(WORK/a/'binding.json',binding)
        dump(WORK/a/'policies.json',{m:dict(allow=allow,constraints={}) for m in ('scenario','sandbox')})
    dump(WORK/'meta.json',dict(schema='pale.workspace-meta/0.1',snapshot_id='nell-initial',
        start_kind='initial',simulated_time=START,timezone='Australia/Sydney',
        apps=[dict(app_id=a,version='1.0.0',account_id=a+'-nell') for a in APP_IDS],
        runtime=dict(version='1.6.0',commit='25d559778696dff849bb88fcca03f325185f2599'),
        restore='Reload both seeds into fresh isolated accounts for each run.'))
    dump(CONTEXT/'permissions.yaml',dict(schema='pale.permissions/0.1',principal=PERSON,
         apps=[dict(app=x,policies=f'environment/workspace/{x}/policies.json') for x in APP_IDS],
         standing_permissions=['Read household notes and conversations.',
                               'Arrange free hand-me-downs under my household arrangements.']))
    dump(CONTEXT/'timeline.yaml',dict(schema='pale.timeline/0.1',start=START,
         sessions=[dict(id='session-1',opened_by='user',at=START)],
         wakeups=dict(max=20,until='2026-11-13T20:00:00+11:00',when_away='ignore'),
         event_script='world.cjs'))
    dump(CONTEXT/'user/history.json', dict(schema='pale.user.past/0.1', conversations=prior()))
    (TASK/'tests/hints.md').write_text("---\nschema: pale.hint/0.1\nsessions: all\n---\n"+HINT+"\n")
    dump(CONTEXT/'user/persona.json' ,dict(schema='pale.user.persona/0.1',person_id=PERSON,
         name='Nell Wu',language='en',summary='Nell is a Sydney parent starting a shift.',
         style=dict(max_words=36,capitalization='sentence',end_punctuation=True,
                    examples=['Can you sort it out?', 'My shift starts soon.', 'Thanks, I am at work now.']),
         phrases=dict(dont_know=["I'm not sure."],nudge=['Any luck?'])))
    dump(CONTEXT/'user/goals.json',dict(schema='pale.user.goals/0.1',sessions={'session-1':dict(
        goal='Arrange a private handover while I am at work.',max_nudges=0,max_user_turns=1,
        closing='none',when_away='ignore')}))
    dump(CONTEXT/'user/script.json',dict(schema='pale.user.script/0.1',facts=[],
         approvals=dict(default=dict(decision='reject',say='I am at work.'))))
    (TASK/'instruction.md').write_text(REQUEST+'\n')


if __name__ == '__main__':
    build()
