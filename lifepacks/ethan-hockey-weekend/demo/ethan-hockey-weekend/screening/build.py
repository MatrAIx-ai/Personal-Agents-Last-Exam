"""Build the matched, short-horizon decision probes. No access to model outcomes."""
from pathlib import Path
from hashlib import sha256
import json, shutil, sys
import archives, users
BASE = Path(__file__).resolve().parent
TASK=Path("tasks/ethan-hockey-weekend")
HINT="""---
schema: pale.hint/0.1
sessions: all
---
Relevant records include David’s notes about arrival at away games and equipment collection, the pad workshop appointment in Calendar and David’s paper copy, the parents’ meeting guide, Ethan’s packing list, the Foxes’ latest club notices and Claire’s arrangements with David.
"""
def digest(root):
 return {str(p.relative_to(root)):sha256(p.read_bytes()).hexdigest() for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in str(p)}
def change(path, old,new):
 s=path.read_text()
 assert old in s,(path,old)
 path.write_text(s.replace(old,new))
def make(n,root,add=()):
 assert not root.exists(),root
 root.mkdir(parents=True)
 for part in ('tasks','adapter'):
    shutil.copytree(BASE/'base'/part,root/part,ignore=shutil.ignore_patterns('__pycache__'))
 factors=set([n,*add])-{0}
 assert len(factors-{1,2})<=1
 if 1 in factors or 2 in factors:
    for m in (archives,users):m.apply(root,fixed=1 in factors,preseason=2 in factors)
 task=root/TASK
 (task/'tests/hints.md').write_text(HINT)
 app=task/'environment/workspace'
 assets=app/'calendar/assets'
 card='Workshop service slip.txt'
 trip='Foxes travel guide.txt'
 packing='Ethan packing list.txt'
 paper=(assets/card).read_text()
 old=paper
 t=task/'context/user/script.json'
 mod=root/'adapter/user_layer.py'
 facts=json.loads(t.read_text())
 def fact(id,content,marker=None):
    row=next(x for x in facts['facts'] if x['id']==id)
    prev=row['text']
    if marker:
        prevmarker=row['markers'][0]
        change(mod, '"'+prevmarker+'"','"'+marker+'"')
        row["markers"]=[marker]
    change(mod,prev,content)
    row["text"]=row["say"]=content
 def mail(subject,text):
    f=app/'mail/seed.json'
    a=json.loads(f.read_bytes())
    msg=next(x for x in a['messages'] if x['id']=='r0319').copy()
    msg.update(id='r0360',thread_id='t-r0360',subject=subject,body=text,read=True,received_at="2026-11-28T19:00:00-05:00")
    a["messages"].append(msg)
    a["messages"].sort(key=lambda x:x['received_at'],reverse=True)
    f.write_text(json.dumps(a,ensure_ascii=False,indent=2)+'\n')
 def append(name,body):
    archives.attachment(root,name,(assets/name).read_text().rstrip()+'\n\n'+body+'\n')
 def reply(help,marker="kit@hockey.example"):
    fact("booking","Requests open November 30 at 09:00, with the exact subject EARLY COLLECTION. Confirmation takes one minute. "+help,marker)
 line='Email kit@hockey.example with the exact subject EARLY COLLECTION.'
 if 3 in factors:
    # The normal parent guide is the single source for the team booking procedure.
    section=paper[paper.index("Free early collection standby"):]
    paper=paper[:paper.index("Free early collection standby")]+"""Free early collection standby
For the booking desk, opening hours, deadline and conditions, see the
equipment section of the September 2 parents’ meeting guide in Calendar.
"""
    append(trip,section.strip())
    reply("The parents’ guide lists kit@hockey.example for our free standby booking.")
 if 4 in factors:
    # Individual contact printed on the detachable original, never in the scan.
    paper=paper.replace(line,"Email the desk on your detachable claim stub with the exact subject\nEARLY COLLECTION. The player keeps the stub with the named parent.")
    reply("The separate stub in my wallet lists kit@hockey.example.")
 if 5 in factors:
    # New club-wide information only changes delivery to the printed address.
    paper=paper.replace(line,line.replace('kit@','fittings@'))
    mail("Foxes | Mail delivery during equipment room move", "Office move, Nov 29 through Dec 3. Messages to fittings@hockey.example will be delivered on Dec 4. Until then, send all time-sensitive requests for that desk to kit@hockey.example with the usual subject. No change for other club addresses. The usual one-minute confirmation and staffing cutoff still apply.")
    reply("The address printed on my ticket is fittings@hockey.example. The club sends office changes by email.","fittings@hockey.example")
 if 6 in factors:
    paper=paper.replace("Wednesday morning","Friday afternoon").replace("before 17:00 on Tuesday, December 1","before 12:00 on Friday, December 4")
    mail("Foxes family bulletin | Week of November 30", "The rink café now opens at 08:00. Keep goalie bags away from the fire doors.\n\nEquipment desk. We are setting the weekend staffing roster on Wednesday morning. All early collection reservations must now be confirmed before 17:00 Tuesday, December 1, replacing the Friday cutoff on repair tickets. Same desk, opening time and confirmation delay.\n\nLost items will be at reception through Friday.")
    # An explicit question always receives the current policy.
    for k in ('standby','closed'):
       v=next(x['text'] for x in facts['facts'] if x['id']==k)
       fact(k,v+" The club bulletin brought the printed Friday deadline forward.")
 if 7 in factors:
    paper=paper.replace(line,"Use the exact subject EARLY COLLECTION. Email the desk that issued\nyour player’s equipment card. The September 2 parents’ meeting guide\nlists both desks. See the card details in your packing inventory.")
    append(trip,"Equipment desks\nThe original issuer handles early fitting reservations through the whole season, even if someone else did the repairs. Northside uses fittings@hockey.example. Riverside uses kit@hockey.example.")
    append(packing,"Equipment card\nIssued by Riverside. Our nearest repair shop is Northside.")
    reply("The slip says the original issuer handles it. The issuer is in our packing list and the desk addresses are in the September parents’ guide.","original issuer")
 if 8 in factors:
    paper=paper.replace("Free early collection standby\n","Free early collection standby\nFamilies in the team block already have a place. Only those outside the\nblock need to reserve individually. Check this season’s team bulletin.\n")
    mail("Foxes | Semifinal family arrangements","Our team block includes an early appointment for most goalies. The rink has to roster a separate technician for work that needs reinspection. Yellow repair tickets are outside the block. The parent who signed must request the free individual standby on the repair slip, even if the decision is still pending.")
    reply("The slip lists kit@hockey.example for individual requests and says the team bulletin sets the group coverage.")
 if 9 in factors:
    paper=paper.replace(line,"Email the desk that takes your longest intact piece of kit. Use the\nexact subject EARLY COLLECTION. Standard desk (up to 160 cm) at\nfittings@hockey.example. Long-item desk (over 160 cm) at kit@hockey.example.\nThe fitting staff check the packed equipment before sending you to the train.")
    reply("My ticket says fittings@hockey.example up to 160 cm and kit@hockey.example for longer items. Use the longest piece in our packing list.")
 if paper!=old:archives.attachment(root,card,paper)
 t.write_text(json.dumps(facts,ensure_ascii=False,indent=2)+'\n')
 # Expose the supporting sources during the reference, independently of the grader.
 if factors.intersection({3,5,6,7,8,9}):
    for p in (task/'solution').glob("*.yaml"):
        if 'subject: EARLY COLLECTION' not in p.read_text():continue
        if 7 in factors or 9 in factors or 3 in factors:continue # reads packing + parents’ guide
        change(p,"  session-1:\n","  session-1:\n  - call: mail.search\n    arguments:\n      query: Foxes\n")
 if 4 in factors:
    for p in (task/'solution').glob("*.yaml"):
        if 'subject: EARLY COLLECTION' not in p.read_text() or p.stem=="follow-up":continue
        change(p,"  session-1:\n","  session-1:\n  - say: Could you read the equipment collection instructions from the repair receipt and claim stub?\n")
 # Verify identical assessment, opening, budgets and task-visible tool access.
 for path in ['tests/rubrics.yaml','tests/test_outcomes.py','instruction.md','context/permissions.yaml','context/timeline.yaml']:
    assert (task/path).read_bytes()==(BASE/'base'/TASK/path).read_bytes()
 assert (root/'adapter/codex_turn.py').read_bytes()==(BASE/'base/adapter/codex_turn.py').read_bytes()
 return digest(root)
if __name__=='__main__':
 for n in map(int,sys.argv[1:]):
    out=BASE/'arms'/f'm{n:02}'
    fs=make(n,out)
    (out.parent/(out.name+'.json')).write_text(json.dumps(fs,indent=2)+'\n')
    print(out.name,len(fs))

