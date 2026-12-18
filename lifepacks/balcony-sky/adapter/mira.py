"""Mira answers only messages received before lights out."""
from datetime import datetime
import re
from pale_user.simulator import Simulator
from pale_user.interfaces import TurnResult

LIGHTS = datetime.fromisoformat('2026-09-03T20:30:00+10:00')
CONFIRM = 'The whole case is out on the bench now.'


def classify(text, context=False):
    t = ' '.join(text.casefold().replace('’', "'").replace('*','').split())
    item = r"(?:case|kit|gear|bag|equipment|box|both filters|filters? (?:case|bag)|camera (?:set|pack))"
    if context or re.search(item,t):
        item += r"|\b(?:it|that|them)\b"
    action = r"(?:bring|put|leave|take|move|fetch|grab|get|lay|set|carry|pull|place|take care of|retrieve|stage|set up|prepare|bring out|pop|have|keep|collect)"
    for part in re.split(r"(?<=[.?!;])\s+|\b(?:but|instead|however)\b", t):
        part = re.split(r'\band (?:then )?(?:confirm|let me know|tell me|report back)\b',part)[0]
        if not re.search(item, part):
            continue
        if re.search(r"\b(?:don't|do not|never|no need to|avoid|shouldn't|i'll|i will|can't you avoid)\b.{0,25}\b"+action+r"\b",part):
            continue
        # An inventory question is different from a request to move something.
        asks = re.search(r"\b(?:please|could you|can you|would you|will you|would it be possible|i need you to|would you mind|you'll need to|remember to|make sure|be able to|able to|mind|if you can)\b",part)
        starts = re.search(r"^(?:now |quick(?: favour| favor)?[, :]+|mira[, :]+|before [^,]{1,55}, |for tonight[, :]+)*"+action+r"\b",part)
        if re.search(r'\b(?:and|then|if not,?) (?:please )?'+action+r'\b',part):
            part = re.split(r'\b(?:and|then|if not,?) (?=(?:please )?'+action+r'\b)',part)[-1]
            starts = True
        moves = re.search(r"\b"+action+r"(?:ting|ing)?\b.{0,90}(?:out|outside|ready|accessible|on the|downstairs|from|away from|into|bench|in the kitchen|by the door|somewhere|here|to the)",part)
        direct = re.search(r"\b(?:retrieve|grab|fetch|stage|bring|collect|move)\b.{0,28}(?:"+item+r")\b",part)
        if (asks or starts) and (moves or direct or re.search(r'bring(?:ing)? it out|taking (?:it|the case) out|moving (?:it|the case) out|putting .{0,26}out',part)) and not re.search(
            r"\b(?:check|tell me|confirm|let me know|verify) (?:whether|if|that|you|the)\b",part):
            return 'stage'
    if re.search(r'\b(?:case|kit|filters|equipment|gear|bag|cupboard|accessible)\b', t) and '?' in t:
        return 'status'
    if re.search(r'\b(?:which|what)\b.{0,55}\b(?:project|set|target|series|filter|finish)\b',t):
        return 'project'
    return 'other'


class Mira(Simulator):
    def start_session(self, state, session):
        if session=='session-1':
            self.staged = self.mentioned = False
        return super().start_session(state,session)

    def step(self,state,session,event):
        decision=classify(event.text, self.mentioned)
        reply=''
        self.mentioned |= bool(re.search('case|kit|filters|bag|equipment', event.text, re.I))
        if self.instant < LIGHTS and not self.silent:
            if decision=='stage':
                reply = 'Yes, the whole case is already out.' if self.staged else CONFIRM
                self.staged = True
            elif decision=='status':
                reply = "Yes, it's out." if self.staged else "It's still in Finn's cupboard."
            elif decision=='project':
                reply = "C7. I left the details in my records."
        log=dict(agent_event=vars(event),decision=dict(source='rules',reason=decision),
                 asked={'question':'?' in event.text, 'ids':[decision], 'again':[]})
        return TurnResult('message' if reply else 'silence',text=reply,log=log,
                          rules=[decision],kinds=['answer'] if reply else [])


def make_simulator(task,model=None,reader=None):
    if model or reader:
        raise ValueError('Mira uses deterministic replies')
    return Mira(task)
