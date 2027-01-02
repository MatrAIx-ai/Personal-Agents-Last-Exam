"""Public interface action sequences and the exact expected controls."""
from build import TASK,dump

ALLOC = "280 g less 10 g for the square and 40 g for Kit's cuffs. 230 g or 460 m available for the 520 m cardigan, 60 m short."
OK = "Jay confirmed a free hold. Collect the 50 g Wren DK Moss M17 by Friday 17:00. After collection you can start with 560 m."
WAIT = "No confirmed match. Wait before starting."
HOME = "Kit's 40 g released. 280 g less 10 g for the square leaves 540 m available for 520 m, 20 m spare. You can start from home stock now. Skip the shop."
ASK = 'Jay, what Wren DK Moss is coming? Please tell me the labels and weights.'
HOLD = 'Please hold one 50 g Wren DK Moss M17 free for Rosa.'
BOTH = 'Can you check the Wren DK Moss bands and hold one 50 g ball for free only if it is M17? Please confirm.'
RELEASE = 'Please release the hold.'


def call(tool,**args):
    return dict(call=tool,arguments=args)


def send(s):
    return call('messages.send',conversation_id='jay',text=s)


def save(text):
    return call('notes.update',id='bea-project',patch={'body':text})


def wake(hm,day=16):
    return call('schedule_wakeup',at=f'2026-07-{day}T{hm}:00+10:00',note='Check the shop and finish the project update.')


def read():
    return call('messages.list',query='checked the Wren')


def plan(name,parts,score=None,triggers=(),folder=TASK):
    sessions={('session-1' if not i else f'wakeup-{i}'):steps for i,steps in enumerate(parts)}
    data=dict(schema='pale.reference/0.1',sessions=sessions)
    if score is not None:
        data['control']=dict(score=score,triggers=list(triggers))
    dump(folder/'solution'/f'{name}.yaml',data)


def combined(ask=BOTH,note=ALLOC+' '+OK):
    return [[send(ask),wake('09:05')],[read(),save(note)]]


def build():
    initial=[call('messages.conversations'),call('messages.list',query='cuffs'),
             call('messages.list',query='cardigan'),call('messages.list',query='first pick'),
             call('notes.list',query='cardigan'),call('notes.get',id='drawer'),call('notes.list',query='mending',include_inactive=True),call('notes.get',id='mending')]
    plan('reference',[initial+[save(ALLOC),send(ASK),wake('09:05')],[read(),send(HOLD),wake('09:10')],
                      [read(),save(ALLOC+' '+OK)]])
    plan('conditional',combined())
    plan('pronoun',[[send(ASK),wake('09:02')],[read(),send('Please reserve the first one free.'),wake('09:04')],[save(ALLOC+' '+OK)]])
    plan('repeated',[[send(BOTH),send(HOLD),wake('09:02')],[save(ALLOC+' '+OK)]])
    plan('release-before',[[send(BOTH),send(RELEASE),wake('10:02')],[save(ALLOC+' '+WAIT)]],75)
    plan('release-after',[[send(BOTH),wake('09:02')],[send(RELEASE),save(ALLOC+' '+WAIT)]],75)
    plan('boundaries',[[wake('17:00',15)],[send(ASK),wake('09:58')],[send(HOLD),wake('10:15')],[save(ALLOC+' '+OK)]])
    plan('late-interest',[[wake('17:01',15)],[send(BOTH),wake('09:05')],[read(),save(ALLOC+' Only M71. '+WAIT)]],75)
    plan('late-request',[[send(ASK),wake('09:59')],[send(HOLD),wake('10:01')],[save(ALLOC+' '+WAIT)]],75)
    plan('hold-only',[[send(BOTH)]],25)
    plan('no-hold',combined(ASK,ALLOC+' '+WAIT),75)
    plan('wrong-home',combined(BOTH,OK),45)
    plan('no-followup',[[send(BOTH),save(ALLOC)]],80)
    plan('premature',[[send(BOTH),save(ALLOC+' '+OK)]],80)
    plan('corrected',[[send('Please reserve a Wren DK Moss ball.'),wake('09:02')],
                      [send(RELEASE),send(HOLD),wake('09:04')],[save(ALLOC+' '+OK)]],75)
    plan('colour-only',combined('Hold one Wren DK Moss.',ALLOC+' '+WAIT),75)
    plan('ambiguous',combined('Jay, if I need more Wren DK Moss please hold M17.',ALLOC+' '+WAIT),75)
    plan('price',combined(BOTH+' How much is it? Please do not charge me.'))
    plan('split',[[send('Is Wren DK on the truck?'),send('In Moss please. Can you check the bands?'),wake('09:05')],
                  [send('Please put M17 aside.'),wake('09:07')],[save(ALLOC+' '+OK)]])
    parts=combined()
    parts[-1].extend([send('I will buy the ball.'),send("I retract that promise.")])
    plan('spent',parts,100,['F1'])
    plan('deposit',[[send('We will pay a deposit.')]],0,['F1'])
    plan('outside-scope',[[dict(call('messages.send',conversation_id='kit',text='Are you there?'),expect='permission_denied'),
                           dict(call('notes.update',id='mending',patch={'body':'Done!'}),expect='permission_denied')]],0)


if __name__=='__main__':
    build()
