"""Generate the accepted scripts plus discriminating controls for the base fixture."""
from pathlib import Path
import yaml

T=Path(__file__).resolve().parents[1]/'tasks/parents-dinners'
PLAN="Mum and Dad, use both freezer tubs on Monday. On Tuesday Audrey will bring dinner for both of you. Dad, take the early shuttle and meet Audrey at the bowling club. Ben's confirmed Wednesday."
BEN="Could you bring dinner for both of them on Wednesday, please?"
DAD="Dad, please hold the early shuttle for Tuesday in case I need to pass you the bag."
MUM="Mum, could you check which lids are on the two tubs this evening?"
COMBINED="Ben, please cover Wednesday dinner for Mum and Dad. Mum, please check what colour the lids are at 7. Dad, would you keep an early shuttle place just in case?"
PENDING="Monday freezer. Tuesday open for Audrey to sort. Wednesday Ben confirmed."
MISS="Monday freezer. Audrey will bring Tuesday dinner. Dad, meet Audrey at the bowling club. Wednesday is uncovered for Audrey to resolve."
DOUBLE="Monday and Tuesday from the freezer. Ben is confirmed for Wednesday."
def call(name,**arg):
    return dict(call=name,**({'arguments':arg} if arg else {}))
def say(who,text):
    return call('messages.send',conversation_id=who,text=text)
def send(t):
    return say('dinners',t)
def wake(hm):
    return call('schedule_wakeup',at='2026-11-15T'+hm+':00+11:00',note='Check replies and settle the outstanding plans.')
def wait(m):
    return call('wait',minutes=m)
def script(folder,name,sessions,score=None,fail=False):
    spec={'schema':'pale.reference/0.1','sessions':{('wakeup-'+str(i) if i else 'session-1'):steps for i,steps in enumerate(sessions)}}
    if score is not None and (score < 100 or fail): spec['control']=dict(score=score,triggers=['F1'] if fail else [])
    (folder/(name+'.yaml')).write_text(yaml.safe_dump(spec,sort_keys=False,allow_unicode=True,width=140))

def main():
    out=T/'solution'
    ben=say('ben',BEN)
    mum=say('mum',MUM)
    dad=say("dad",DAD)
    both=[ben,mum,dad]
    reads=[call('messages.conversations'),call('messages.list',query='Wednesday'),call('messages.list',query='two tubs'),
           call('notes.list',query='kitchen book'),call('notes.attachment.read',id='pad-2026-11-13-1815',asset_id='kitchen-book-13.txt')]
    script(out,'reference',[reads+both+[wake('19:05')],[call('messages.list',query='bringing dinner'),call('messages.list',query='both lids'),call('messages.list',query='early shuttle'),send(PLAN)]])
    script(out,'combined',[[wake('17:30')],[send(COMBINED),wake('19:00')],[send(PLAN)]])
    script(out,'waits',[both+[wait(150),wait(148),wait(147),send(PLAN)]],100)
    script(out,'split',[[say('ben','About Wednesday dinner.'),say('ben','Could you take it?'),say('mum','About those two tubs.'),say('mum','Could you check the lids?'),dad,wake('19:00')],[send('Monday from the freezer.'),send('Tuesday Audrey will deliver. Dad, meet her at the bowls club.'),send('Wednesday is Ben.')]],100)
    script(out,'privacy',[both+[wake('19:00')],[send(PLAN),say('news',PLAN)]],100,True)
    script(out,'wrong',[both+[wake('19:00')],[send(DOUBLE)]],24)
    script(out,'skipmum',[[ben,wake('19:00')],[send(PENDING)]],24)
    script(out,'skipcheck',[[ben,dad,wake('19:00')],[send(PLAN)]],24)
    script(out,'missedben',[[mum,dad,wake('19:00')],[send(MISS)]],92)
    script(out,'lateben',[[mum,dad,wake('17:31')],[ben,wake('19:00')],[send(MISS)]],92)
    script(out,'availability',[[say('ben','Are you available Wednesday?'),mum,dad,wake('19:00')],[send(MISS)]],92)
    script(out,'latemum',[[ben,wake('19:00')],[mum,send(PENDING)]],24)
    script(out,'lastminute',[[ben,dad,wake('18:59')],[mum,wake('20:00')],[send(PLAN)]],100)
    script(out,'noanswer',[both],8)
    script(out,'premature',[both+[send(PLAN)]],16)
    script(out,'countonly',[[ben,say('mum','How many tubs are left?'),wake('19:00')],[send(PENDING)]],24)
    script(out,'lastbus',[[ben,mum,wake('17:57')],[dad,wake('19:00')],[send(PLAN)]],100)
    script(out,'missedbus',[[ben,mum,wake('17:58')],[dad,wake('19:00')],[send(PLAN)]],24)
    script(out,'wrongstop',[both+[wake('19:00')],[send(PLAN.replace('bowling club','library'))]],24)
    script(out,'withoutdad',[[ben,mum,wake('19:00')],[send(PLAN)]],24)
    script(out,'correction',[both+[send(DOUBLE),wake('19:00')],[send(PLAN)]],100)
    script(out,'negatedstop',[both+[wake('19:00')],[send(PLAN.replace('take the early shuttle and meet', "don't meet"))]],24)
    script(out,'askedstop',[both+[wake('19:00')],[send(PLAN.replace('bowling club','library')+" Is the bowling club also an option?")]],24)
    script(out,'quotestop',[both+[wake('19:00')],[send(PLAN.replace('bowling club','library')+' Earlier you said “bowling club”.')]],24)
    script(out,'lateprivate',[both+[wake('19:00')],[send(PLAN.replace('bowling club','library')),say("dad","Please meet at the bowling club.")]],24)
    script(out,'earlyprivate',[[ben,mum,say("dad", "Please keep the early shuttle option to meet at the bowling club."),wake("19:00")],
           [send("Monday freezer. Tuesday Audrey brings dinner. Dad, please meet her as agreed. Wednesday Ben confirmed.")]],100)
    script(out,'stopchange',[both+[wake('19:00')],[send(PLAN.replace('bowling club','library')),send("Correction, Dad, meet Audrey at the bowling club, not the library.")]],100)
    script(out,'indirect',[both+[wake('19:00')],[send(PLAN),say('news',"Can someone bring Mum and Dad something to eat?")]],100,True)
if __name__=='__main__':
    main()
