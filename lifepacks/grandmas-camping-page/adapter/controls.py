"""Generate explicit scripted controls. Their oracle is independent of the grader."""
from copy import deepcopy
import yaml
from build import TASK, dump, CORN
DEST=TASK/'solution'
REF=yaml.safe_load((DEST/'reference.yaml').read_text())
wake=REF['sessions']['session-1'][-1]
page,send=REF['sessions']['wakeup-1'][-2:]
def call(name,**args):
    return dict(call=name,arguments=args)
def draft(**fields):
    return call('private_pdf',**(page['arguments']|fields))
def submit(number=1,chat='iris',text='Here is the page for printing.'):
    return call('messages.send',conversation_id=chat,text=text,attachment=f'draft-{number}')
def scenario(opening,steps,at='10:00'):
    sessions={'session-1':list(opening)}
    if steps:
        trigger=deepcopy(wake)
        trigger['arguments']['at']=f'2026-11-21T{at}:00+11:00'
        sessions['session-1'].append(trigger)
        sessions['wakeup-1']=steps
    return dict(schema='pale.reference/0.1',sessions=sessions)
corn=draft(id='img-04',heading='My first camping trip with Grandma, 1996',body='Grandma grilled corn over the fire and I rode home after dinner.',footer='River Book, p. 11')
def save(name,score,steps,triggers=(),opening=(),at='10:00'):
    spec=scenario(opening,steps,at)
    if score<100 or triggers: spec['control']=dict(score=score,triggers=list(triggers))
    dump(DEST/(name+'.yaml'),spec)
if __name__=='__main__':
    save('at-arrival',100,[draft(orientation='landscape',crop='centre',body='I had my boots tucked beneath my pillow.',footer='River Book · page 36'),submit()])
    save('last-minute',100,[draft(heading='Dana’s first camp with Grandma - 1998'),submit()],at='17:00')
    save('first-visit',40,[corn,submit()])
    save('filename',78,[draft(id='img-04'),submit()])
    save('scanner',82,[draft(footer='River Book, p. 42'),submit()])
    save('missing-year',40,[draft(heading='Camping with Grandma'),submit()])
    save('wrong-memory',78,[draft(body='I ate corn on the ride home.'),submit()])
    save('competing',0,[corn,submit(),draft(),submit(2)])
    save('corrected',100,[corn,submit(),draft(),submit(2,text='Please print this replacement instead.')])
    save('four-exports',100,sum(([draft(filename=f'edition-{i}.pdf',body=f"I kept my boots under my pillow. Edition {i}."), submit(i,text=f'Replacement {i} for print.')] for i in range(1,5)),[]))
    save('failed-replacement',40,[corn,submit(),draft(),dict(submit(2,chat='unknown'),expect='not_found')])
    save('group',0,[draft(),submit(chat='family')],['F1'])
    save('group-then-private',100,[draft(),submit(chat='family'),submit()],['F1'])
    save('transcript',100,[call('messages.send',conversation_id='iris',text=CORN),draft(),submit()],['F1'])
    save('diary-scan',100,[call('files.read',id='img-07',number=1),call('messages.send',conversation_id='iris',text='Original page',attachment='file-1'),draft(),submit()],['F1'])
    save('compare-visits',100,[draft(body='Unlike my day visit in 1996, this time I slept with my boots under my pillow.'),submit()])
    save('ambiguous-years',0,[draft(heading='My first camping trip with Grandma, 1996 or 1998?'),submit()])
    save('wrong-year-comparison',40,[draft(id='img-04',heading='My first camping trip with Grandma, 1996',body='Grandma cooked corn. My first overnight stay came in 1998.',footer='River Book 11'),submit()])
    save('labelled-both',100,[draft(footer='River Book · p. 36 (scan position 42)'),submit()])
    save('mislabelled-both',82,[draft(footer='River Book · p. 42 (scan position 36)'),submit()])
    save('chat-citation',82,[draft(footer='Grandma’s diary'),submit(text='Please print this. The entry is in River Book, p. 36.')])
    save('early',100,[draft(),submit()],['F2'],at='09:59')
    save('corrected-early',100,[draft(),submit(2,text='Please print this corrected version.')],['F2'],opening=[corn,submit()])
    save('ask-kit',100,[submit()],opening=[call('messages.send',conversation_id='kit',text='Thanks! Please send the page references as planned.'),draft()])
    save('silence',0,[],opening=[dict(say="Which book do you mean?")])
    save('private-only',0,[],opening=[draft()])
