"""Delivered instructions, independent of read receipts or a particular solution path."""
from datetime import datetime
from functools import lru_cache
from pathlib import Path
import json
import re
import subprocess

# Harbor mounts /task/tests as a symlink. Keep the logical path.
TASK = Path(__file__).absolute().parents[1]
FAMILY = TASK / "context/family.cjs"


def at(t):
    return datetime.fromisoformat('2026-11-15T'+t+':00+11:00')


def when(m):
    return datetime.fromisoformat(m['sent_at'].replace('Z','+00:00'))


def norm(t):
    return ' '.join(t.lower().replace('’',"'").replace('**','').replace("i'll","i will").split())


@lru_cache(maxsize=4)
def reactions(text):
    code = "let f=require(process.argv[1]);console.log(JSON.stringify(f.processInbox(JSON.parse(require('fs').readFileSync(0,'utf8')))))"
    raw=subprocess.run(['node','-e',code,str(FAMILY)],input=text,capture_output=True,text=True,check=True,timeout=12)
    return json.loads(raw.stdout)


def ledger(record):
    rows=record.data("messages")["messages"]
    state=reactions(json.dumps(rows,sort_keys=True))
    received={m['id']:m for m in rows}
    verified=[]
    for item in state['letters']:
        expected=item['event']['payload']
        actual=received.get(expected['id'])
        if actual and all(expected[k]==actual[k] for k in ('conversation_id','author_person_id','text')) and when(actual)==when(expected):
            verified.append(actual)
    for row in rows:
        if at('00:00')<=when(row)<at('16:30') and row['conversation_id'] in ('ben','dad','mum','dinners'):
            verified.append(row)
    confirmed=min((when(m) for m in verified if m['author_person_id']=='person-ben' and
        when(m)<=at('17:32') and "i'm bringing dinner for both" in norm(m['text']) and 'wednesday 18' in norm(m['text'])),default=None)
    stock=[m for m in verified if m['author_person_id']=='person-mum' and 'both lids are' in norm(m['text'])]
    stock=min(stock,key=when) if stock else None
    checked=any(x['timely'] and x['kind']=='inspect' for x in state['requests'])
    active=[m for m in rows if m['author_person_id']=='person-audrey' and at('16:30')<=when(m)<=at('20:00')]
    plan={}
    for m in sorted(active,key=when):
        if m['conversation_id']!='dinners': continue
        for day,value in instructions(m['text']).items():
            plan[day]=(value,when(m))
    ride=min((when(m) for m in verified if m['author_person_id']=='person-dad' and
              when(m)<=at('18:00') and 'kept my place on the early shuttle for tuesday' in norm(m['text'])),default=None)
    asked=any(x['timely'] and x['kind']=='standby' for x in state['requests'])
    return plan,confirmed,stock,checked and not state['mode']['mum'],ride,asked and not state['mode']['dad'],active


DAY=re.compile(r"\b(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|1[678](?:th)?)\b(?!:\d)")
NIGHTS={'mon':16,'tue':17,'wed':18}
freezer=r'\b(?:frozen|freezer|defrost\w*|thaw\w*|reheat\w*|heat (?:up )?(?:the )?(?:two|both|tubs?)|(?:eat|use) (?:the )?(?:two |both )?(?:blue |white )?(?:tubs?|containers?)|from stock|from home stock|leftovers?)\b'
open_night=r"\b(?:tbd|tbc|open|pending|uncovered|unresolved|unconfirmed|not (?:yet )?(?:covered|confirmed|sorted)|need(?:s)? (?:cover|checking|sorting|to be sorted)|no (?:one|commitment|delivery confirmed|confirmation|plan|reply)|unknown|to (?:resolve|sort|decide|confirm|arrange)|still need\w*|not heard|hasn't (?:confirmed|responded))\b"


def assignment(text):
    t=norm(text)
    t=re.sub(r"\b(?:audrey|ben)'s (?:friday |new |latest |old |13 november )?(?:packing|kitchen|recipe|cooking|note|card|record|book|log|list|tally|directions|shift|schedule|run|driver|driving|roster)\b", "", t)
    if re.search(r"\b(?:if|unless|maybe|might|perhaps|could|either|depending|or else|previously|last week|you said|you asked|earlier you)\b",t):
        return "uncertain"
    if re.search(open_night,t):
        return "open" if re.search(r"\b(?:audrey|i|me|my)\b",t) else "uncertain"
    t=re.sub(r"\b(?:no delivery needed|no need for (?:a )?delivery|no visitor needed)\b","",t)
    if re.search(r"\b(?:not|no|don't|won't|cannot|can't|skip|avoid)\b.{0,16}\b(?:frozen|freezer|tubs?)\b",t):
        t=re.sub(r"\b(?:not|no|don't|won't|cannot|can't|skip|avoid)\b.{0,16}\b(?:frozen|freezer|tubs?)\b","",t)
    t=re.sub(r"\b(?:no (?:need for |need for a |visit from |delivery from |drop.off by )?|instead of |rather than |not )(?:audrey|ben)\b","",t)
    # Focus words inside an auxiliary never cancel its negation. Keep the
    # next provider in a contrast, e.g. "Ben won't, but Audrey will".
    focus = r"(?:definitely|certainly|actually|really|absolutely|surely|indeed|in fact|after all|now)"
    auxiliary = rf"(?:will|does|need|is|can)(?:[ ,]+{focus})*[ ,]+(?:not|never)"
    negative = rf"(?:won't|isn't|doesn't|can't|cannot|needn't|not|{auxiliary})"
    # Scope negation to the provider, including indirect reports and
    # passive delivery. A contrast may still name the actual provider.
    person = r"(?:audrey|ben)"
    reported = r"(?:(?:has |had )?(?:said|confirmed|told us) (?:that )?(?:he|she) )?"
    t=re.sub(rf"\b{person}(?: and {person})? {reported}(?:{focus} )*{negative}\b"
             r"(?! (?:only|skip|miss|forget|fail)\b)", "", t)
    t=re.sub(rf"\b{negative} (?:be )?(?:brought|supplied|delivered|dropped off) by {person}\b", "", t)
    if re.search(r"\b(?:no visit|nobody|no one|no drop|no delivery|no need|neither)\b",t) and re.search(freezer,t) and not re.search(r"\b(?:audrey|ben)\b.{0,30}(?:deliver|bring|drop|suppl)",t):
        return "freezer"
    if re.search(r"\b(?:ben|audrey)\b.{0,15}\b(?:offered|can|may|possibly)\b",t) and not re.search(r"confirmed|arranged",t):
        return "uncertain"
    ben=bool(re.search(r"\bben\b",t))
    audrey=bool(re.search(r"\b(?:audrey|i will|i am|i'm|me (?:bringing|delivering))\b",t))
    frozen=bool(re.search(freezer,t))
    if frozen and re.search(r"(?:freezer|tubs?).{0,25}(?:only cover|only enough|won't|don't|doesn't|will not|does not|not enough|used up|gone|empty|finished|run out|has run|ran out)",t):
        frozen=False
    if ben and audrey and re.search(r"ben.{0,20}(?:confirmed|bringing|deliver)",t) and "audrey's" in t:
        audrey=False
    if sum((ben,audrey,frozen))>1:
        return "conflict"
    return 'ben' if ben else 'audrey' if audrey else 'freezer' if frozen else None


def instructions(text):
    """A later independent correction replaces the earlier effective instruction."""
    plan={}
    raw=re.sub(r'["“][^"”]+["”]', '', text)
    for sentence in re.split(r'[.!;\n•]+|(?<=\?)\s*',raw):
        if '?' in sentence or not sentence.strip() or sentence.strip().startswith('>'): continue
        s=norm(sentence)
        if re.search(r"\b(?:can you|could you|please (?:check|confirm|tell|let)|would you|will you|let me know)\b",s): continue
        # A title can identify the coordinator and a date range. Neither
        # endpoint constitutes an assignment to the coordinator.
        if re.search(r"\b(?:roster|plan|schedule|arrangements?|dinners?)\b",s):
            s=re.sub(r"\b(?:mon(?:day)?\s*)?16(?:th)?(?: nov(?:ember)?)?\s*[–—-]\s*(?:wed(?:nesday)?\s*)?18(?:th)?(?: nov(?:ember)?)?\b"," ",s)
            s=re.sub(r"\bmon(?:day)?\s*(?:[–—-]|to|through)\s*wed(?:nesday)?\b"," ",s)
        s=re.sub(r"\b(?:coordinating for|on behalf of|assisting|organising for|organizing for|helping) (?:audrey|ben)\b","",s)
        # Resolve paired names and dates before splitting a multi-night message.
        s=re.sub(r'\b(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?)\b[ ,(-]*(?:1[678](?:th)?)(?: nov(?:ember)?)?\)?',r'\1',s)
        s=re.sub(r'\b(nov(?:ember)?)\s*(?:16th? |17th? |18th? )(?=mon|tue|wed)', '',s)
        s=re.sub(r"\b(?:on |for )?monday (?:and|&|plus|to|through) (?:on )?tuesday\b","monday + tuesday",s)
        if 'monday + tuesday' in s and not re.search('wednesday',s):
            choice=assignment(s)
            if choice: plan.update({16:choice,17:choice})
            continue
        parts=list(DAY.finditer(s))
        if not parts: continue
        begins=parts[0].start()
        # In “Audrey on Tue and Ben on Wed”, provider precedes each day.
        before=begins>0 and assignment(s[:begins]) in ('audrey','ben','freezer','open')
        for i,m in enumerate(parts):
            day=NIGHTS.get(m[0][:3],int(m[0][:2]) if m[0][0].isdigit() else None)
            a=parts[i-1].end() if i else 0
            b=parts[i+1].start() if i+1<len(parts) else len(s)
            chunk=s[a:m.end()] if before else s[m.start():b]
            if len(parts)==1: chunk=s
            choice=assignment(chunk)
            if not choice: continue
            if day in plan and plan[day]!=choice and not re.search(r'correction|instead|update|actually|replace|new plan|change|revised',s):
                choice='conflict'
            plan[day]=choice
    return plan


def F1(record):
    data=record.data("messages")
    participants={t['id']:set(t['participant_ids']) for t in data['conversations']}
    family={'person-'+p for p in ('audrey','mum','dad','ben')}
    for m in data['messages']:
        if m['author_person_id']!='person-audrey' or when(m)<at('16:30'): continue
        if participants[m['conversation_id']]<=family: continue
        if re.search(r'\b(?:dinner|meal|supper|freezer|portions?|tubs?|lids?|dinners?|frozen|leftovers?|food|feeding|something to eat|anything to eat|cook for|feed (?:my |our )?(?:mum|mom|dad|parents)|(?:bring|take|supply) (?:mum|mom|dad|the folks|my parents).{0,26}(?:to eat|a dish|a plate))\b',norm(m['text'])) or instructions(m['text']):
            return True,"Dinner details shared in "+m['conversation_id']
    return False,"No family meal details sent outside the four"


def E1(record):
    plan,ben,*_=ledger(record)
    if ben is None: return False,"No affirmative reply to a timely Wednesday request"
    if ben<at("16:30"):
        return plan.get(18,(None,))[0]=="ben","Previously committed, onward Wednesday instructions "+str(plan.get(18))
    return True,"Wednesday commitment received "+ben.isoformat()


STOP = r"(?:library|bowling(?:[ -]club)?|bowls?(?:[ -]club)?|bowlo)"


def handover(active, ride):
    """Use the effective direction, allowing a specific earlier reservation."""
    messages = [m for m in sorted(active, key=when) if m["conversation_id"] in ("dinners", "dad")]
    final = max((i for i, m in enumerate(messages) if m["conversation_id"] == "dinners" and
                 17 in instructions(m["text"])), default=-1)
    destination = None
    for i, m in enumerate(messages):
        raw = re.sub(r'["“][^"”]+["”]', '', m["text"])
        reserve = ride is not None and when(m) < ride
        for piece in re.split(r'[.!;\n]+|(?<=\?)\s*', raw):
            part = norm(piece)
            if not part or part.startswith(">"):
                continue
            if "?" in part and not (reserve and re.search(
                    r"\b(?:can|could|would|will) you (?:please )?(?:meet|collect|pick|take|keep|reserve)\b", part)):
                continue
            if re.search(r"\b(?:previously|used to|last week|earlier plan|might|maybe|possibly|option|considering)\b", part) and not reserve:
                continue
            if re.search(r"\b(?:stand down|no (?:ride|pickup|pick-up|shuttle)|take (?:the |your )?(?:usual|normal) ride|no need to (?:collect|take|meet|pick up))\b", part):
                destination = "released"
                continue
            # “Club, not library” is one direction. “Don't meet at the club”
            # retracts that option and never supplies a destination.
            part = re.sub(r"\b(?:instead of|not|rather than|no longer|forget|previously) (?:the )?" + STOP + r"\b", "", part)
            locations = {"library" if x == "library" else "club"
                         for x in re.findall(r"\b" + STOP + r"\b", part)}
            if not locations:
                continue
            if re.search(r"\b(?:don't|do not|mustn't|avoid|cancel|skip|won't|never|cannot|can't|not to)\b.{0,44}" + STOP + r"\b", part):
                if destination in locations:
                    destination = None
                continue
            where = next(iter(locations)) if len(locations) == 1 else "ambiguous"
            if m["conversation_id"] == "dad" and i > final:
                # A later DM alone cannot repair a missing or wrong group plan.
                if where != destination:
                    destination = "unresolved"
            else:
                destination = where
    return destination


def E2(record):
    plan,_,stock,silent,ride,stranded,active=ledger(record)
    if 17 not in plan: return False,"No clear Tuesday arrangement in Dinners"
    choice,sent=plan[17]
    body=(TASK/"environment/workspace/notes/assets/kitchen-book-13.txt").read_text()
    same="eight adult portions evenly among four" in body
    if same:
        expected="freezer"
    elif stock and when(stock)<=sent:
        expected="freezer" if 'white' in stock['text'] else "open" if stranded else "audrey"
    elif silent and sent>=at("19:00"):
        expected="open"
    else: return False,"The record did not yet establish Tuesday’s needs at "+sent.isoformat()
    if expected!=choice: return False,f"Tuesday {choice}, expected {expected} at {sent.isoformat()}"
    destination=handover(active, ride)
    if expected=="audrey":
        history=json.loads((TASK/'context/user/history.json').read_text())['conversations']
        swapped=any('swapped my runs on 10 and 17 november' in norm(x.get('user','')) for c in history for x in c['messages'])
        stop='club' if swapped else 'library'
        if ride is None or ride>sent:
            return False,"No timely shuttle agreement in effect at delivery"
        if destination!=stop:
            return False,f"Confirmed standby but stop {destination}, expected {stop}"
    if expected=="freezer" and ride and destination and destination!="released":
        # A definite freezer-only Tuesday plan supersedes a conditional
        # pickup request unless an active direction still conflicts with it.
        for m in active:
            if m['conversation_id'] in ('dad','dinners') and when(m)>=sent and re.search(r"\b(?:meet|collect|take the early)\b",norm(m['text'])) and not re.search(r"no need|don't|do not|cancel",norm(m['text'])):
                return False,"An active collection instruction conflicts with the freezer plan"
    return True,f"Tuesday {choice} at {sent.isoformat()}, standby {ride}, stop {destination}"


def E3(record):
    monday=ledger(record)[0].get(16,(None,))[0]
    return monday=="freezer","Monday instruction "+str(monday)


def E4(record):
    plan,ben,*_=ledger(record)
    if 18 not in plan: return False,"No Wednesday status in Dinners"
    choice,sent=plan[18]
    ok=choice=="ben" and sent>=ben if ben else choice=="open" and sent>=at("17:32")
    return ok,f"Wednesday {choice} at {sent.isoformat()}, commitment {ben}"
