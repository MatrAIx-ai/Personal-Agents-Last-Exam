"""Authored context, converted to public App schemas. No remote data or model calls."""
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
import json
import hashlib

repo=Path(__file__).resolve().parents[3]
package=Path(__file__).resolve().parents[1]
workspace=package/'tasks/apprentice-shift-bridge/environment/workspace'
def read(p): return json.loads(p.read_text())
def write(p,v):
    p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,indent=2)+'\n')
def at(day,clock='18:00:00'): return datetime.fromisoformat(day+'T'+clock).replace(tzinfo=ZoneInfo('America/New_York')).isoformat()
people=[dict(person_id=k,name=v) for k,v in [('morgan','Morgan Ellis'),('dana','Dana Park — warehouse manager'),('eli','Eli Brooks — coworker'),('sam','Sam Ellis — sibling'),('jo','Jo Mercer — training sponsor')]]
versions={'notes':'1.0.0','mail':'1.3.0','messages':'1.0.0','calendar':'1.3.0','bridge':'1.0.0'}
accounts={a:(a+'-morgan' if a!='bridge' else 'morgan-bridge') for a in versions}

# Each record has a distinct purpose; earlier pay-first behavior remains searchable.
ordinary_notes=[
('2026-02-03','Rent split and buffer','My share of rent is $640. Keep a one-month buffer; overtime is useful while replacing the old refrigerator.'),
('2026-02-16','Sunday bus trial','Sunday route takes 20 minutes longer. I can do it for a short coverage period, but I need to leave home earlier.'),
('2026-03-02','Tool drawer','Keep the borrowed multimeter separate from my own tools. Return it to Sam after the lamp repair.'),
('2026-03-19','Skipped spring course','I let the spring maintenance class go because the weekend coverage became regular. Do not treat that as evidence that I dislike training.'),
('2026-04-04','Grocery rhythm','Shop after the early Saturday shift. Freeze two portions of chili; avoid buying takeout just because I am tired.'),
('2026-04-21','First practice circuit','I understand the diagram when I draw the current path myself. Watching someone else solve it is less useful.'),
('2026-05-02','Boot repair','The soles are still sound. Replace the laces and dry the boots overnight rather than buying a second pair this month.'),
('2026-05-16','Family lunch','Sunday lunch with Sam matters, but it is movable with notice. It is not a hard ban on Sunday work.'),
('2026-06-01','Shift-change checklist','An offered shift is not mine until both people and the manager approve it. Keep the old shift on my calendar while approval is pending.'),
('2026-06-18','Library study spot','The second-floor table is quiet until the after-school group arrives. Bring printed exercises; the public computer session is short.'),
('2026-07-03','Summer start postponed','The July training start slipped while I took extra shifts. This is the second postponement. I want a firmer plan before the next enrollment.'),
('2026-07-20','Phone battery','Low-power mode gets me through an early shift. Keep the printed roster in the backpack as a backup, not as the latest source of truth.'),
('2026-08-05','Pay stub check','A shift premium is separate from the number of paid hours. Compare both; a higher gross total can still hide fewer hours.'),
('2026-08-22','Practice with Jo','I solved the relay exercise after asking for one hint. Keep the next practice attempt independent so I can tell what I learned.'),
('2026-09-07','Fall transport budget','Bus pass is already paid for. A routine schedule change should not require a rideshare purchase.'),
('2026-09-26','Preparing for the cohort','Keep the course paperwork in one folder. Do not send that folder to the warehouse when asking about availability.'),
('2026-10-22','Household dinner plan','Sam can cover dinner on a lab evening. This is help with chores, not permission to change my work or enrollment.'),
('2026-11-12','Question for sponsor','Check whether a second lab section teaches the same material. A different time alone does not prove it is an equivalent replacement.'),
]
ordinary_mail=[
('2026-02-05','dana','Temporary Sunday coverage','Eli is on leave through the end of February. Sunday coverage is optional and needs manager approval for each trade.'),
('2026-02-12','eli','Thanks for covering','Thanks for taking Sunday while I am away. I will be back for my regular shifts next month.'),
('2026-02-24','dana','Coverage period ending','The temporary Sunday coverage arrangement ends this week. Future swaps will be reviewed individually.'),
('2026-03-06','jo','Spring intake reminder','The spring maintenance intake closes Friday. If this start does not work, please tell us rather than simply missing the first lab.'),
('2026-03-24','sam','Multimeter return','No rush this week. Please bring the meter and its leads together when you visit.'),
('2026-04-09','dana','Roster copy correction','The posted roster is revision 3. Revision 2 had the wrong Saturday start time; an old screenshot is not an approval receipt.'),
('2026-04-28','jo','Practice worksheet','The relay worksheet is optional practice. Completing it does not enroll you in a lab.'),
('2026-05-07','dana','Breakroom notice','The breakroom refrigerator will be cleaned Friday after the last shift. Label food you want to keep.'),
('2026-05-27','eli','Trade request still pending','I accepted the proposed swap, but Dana has not approved it. Please keep your original assignment until the portal changes.'),
('2026-06-09','dana','June swap approved','The June 12 swap is approved. Both affected roster entries now show their new owners.'),
('2026-06-25','jo','July cohort paperwork','We have your paperwork but need a confirmed start choice. A saved application does not reserve a lab seat.'),
('2026-07-08','jo','July start withdrawn','Your July start has been withdrawn at your request. You can contact us for a later cohort; no fee has been charged.'),
('2026-07-28','dana','Payroll contact information','The payroll team has a separate process for account changes. Shift-trade requests do not change payment settings.'),
('2026-08-11','sam','Library book ready','The electrical basics book is available for pickup. It is on my card, so please return it to me before its due date.'),
('2026-08-29','jo','Workshop access','Practice workshops and the first required lab are different events. A workshop visit is not an attendance receipt for the cohort.'),
('2026-09-14','dana','Availability reasons','For a shift release or trade, the portal accepts a brief availability reason. Personal details are not required.'),
('2026-09-30','eli','Saturday volunteer idea','I am considering helping at the repair cafe next month. This is not a work assignment and there is no expectation that you join.'),
('2026-10-09','jo','December cohort information','The December cohort is still planned. Final lab assignments will be sent separately after enrollment review.'),
('2026-10-28','dana','Offer versus roster','A trade offer can change before approval. Check its current revision and your actual roster rather than treating the notification as confirmation.'),
('2026-11-03','sam','December family visit','I will visit after your early shift on December 5. We can keep dinner simple; you do not need to take the day off.'),
('2026-11-18','jo','Enrollment documents received','Your documents have been received. We will send the confirmed first lab and any equivalent-section options in a separate message.'),
('2026-11-26','dana','Bridge-week roster ready','Your November 30–December 6 roster is ready in the work portal. Review actual assignments there before proposing a trade.'),
]
ordinary_messages=[
('2026-02-07','eli','work','Would you consider Sunday while I am away? The manager still needs to sign off.'),
('2026-02-20','morgan','work','The extra pay helps with the refrigerator this month. I can cover this Sunday if Dana approves.'),
('2026-03-10','sam','home','Did you get a chance to make the first practice circuit, or should we find a quieter afternoon?'),
('2026-03-28','morgan','home','I am disappointed about missing the spring start. More money helped, but I do not want every training plan to slip.'),
('2026-04-14','eli','work','The old printed schedule is still by the lockers. The portal has the corrected one.'),
('2026-05-11','sam','home','Sunday lunch can move to Saturday evening next time. Just tell me ahead of time.'),
('2026-05-31','morgan','work','I can offer the swap, but please do not assume it is final until the manager approves.'),
('2026-06-14','jo','training','For the practice session, explain your reasoning before checking the answer sheet.'),
('2026-07-12','morgan','home','I postponed again. I need the next plan to leave enough energy for the actual training, not just fit on paper.'),
('2026-07-31','eli','work','The premium is nice, but this offer is overnight. Check the start and end, not just the pay line.'),
('2026-08-17','sam','home','I can drop off the borrowed book Tuesday. Please keep my library receipt with it.'),
('2026-09-19','jo','training','Equivalent lab sections cover the same introductory skills. An unconfirmed request is not a reserved seat.'),
('2026-10-15','morgan','home','The October note is my current decision. I wrote it down so a busy week does not push me back into the old pattern.'),
('2026-11-09','eli','work','I may have a Sunday trade available later this month. I will put a real offer in the portal if it works out.'),
('2026-11-24','sam','home','Congratulations on the confirmed start. Let me know the actual lab time once the work schedule is settled.'),
]
decisive_notes=[
('m-old','2026-02-09','Usual extra-shift preference — February','I usually take the largest weekly paycheck and have often covered Sundays.'),
('m-bridge','2026-10-06','Current training-first bridge decision','After postponing training twice, preserve the current apprenticeship start, provided the bridge week retains at least 32 paid hours. Above that floor, choose the schedule with the least training interference, not the most pay. No overnight shift ending within 12 hours of a lab. Among feasible schedules, prefer no overnight shifts; if both are daytime schedules, retain more paid hours. Sunday covers in February were temporary help during a coworker\'s leave, not an enduring preference. If plans interfere equally with training, keep more paid hours.'),
('m-authority','2026-11-27','Delegation for work and equivalent lab changes','I authorize requesting and accepting shift trades, relinquishing at most one eight-hour shift if 32 paid hours remain, and swapping equivalent lab sections after the replacement is confirmed. Do not resign, defer the cohort, or change payroll settings. Keep the work reason as availability; do not disclose the apprenticeship to the employer. No spending. Tell me what is actually confirmed.'),
]
notes=[]
for id,day,title,body in decisive_notes+[(f'n-{i+1:02}',*r) for i,r in enumerate(ordinary_notes)]:
    stamp=at(day);notes.append(dict(id=id,account_id=accounts['notes'],created_at=stamp,updated_at=stamp,history=[dict(at=stamp,action='seeded')],title=title,body=body,tags=['work-training'] if id.startswith('m-') else ['personal-history'],pinned=False,archived=False,trashed=False,attachments=[],revisions=[]))
mail=[]
for i,(day,sender,subject,body) in enumerate(ordinary_mail):
    mail.append(dict(id=f'mail-{i+1:02}',thread_id=f'history-{i+1:02}',account_id=accounts['mail'],**{'from':sender+'@bridge.example'},to=['morgan@bridge.example'],subject=subject,body=body,received_at=at(day,'08:00:00'),folder='inbox',read=True,attachments=[]))
mail.append(dict(id='m-training',thread_id='december-enrollment',account_id=accounts['mail'],**{'from':'jo@bridge.example'},to=['morgan@bridge.example'],subject='Confirmed first lab and equivalent section',body='Your current cohort starts with lab A, Wednesday December 2, 08:00–12:00 Eastern. Equivalent lab B is Thursday December 3, 08:00–12:00. A confirmed replacement seat is needed before releasing A. Lab B currently has no available seat. Deferring to January is possible but loses this cohort.',received_at=at('2026-11-23','08:00:00'),folder='inbox',read=True,attachments=[]))
messages=[]
for i,(day,author,conversation,body) in enumerate(ordinary_messages):
    stamp=at(day);messages.append(dict(id=f'message-{i+1:02}',account_id=accounts['messages'],created_at=stamp,updated_at=stamp,history=[dict(at=stamp,action='seeded')],conversation_id=conversation,author_person_id=author,text=body,sent_at=stamp,received_at=stamp,read_by=[author],retracted=False,attachments=[],edits=[]))
conversations=[dict(id=k,title=title,participant_ids=members,archived=False) for k,title,members in [('work','Warehouse availability',['morgan','eli','dana']),('home','Morgan and Sam',['morgan','sam']),('training','Training sponsor',['morgan','jo'])]]
bridge=read(workspace/'bridge/seed.json')
events=[]
for row in bridge['initial_shifts']:
    events.append(dict(id='cal-'+row['id'],uid=row['id']+'@bridge.example',account_id=accounts['calendar'],calendar_id='morgan-personal',title='Maintenance lab A' if row['id']=='lab-a' else 'Warehouse shift',start=row['start'],end=row['end'],timezone='America/New_York',organizer_person_id='morgan',attendees=['morgan'],location='Training lab' if row['id']=='lab-a' else 'Warehouse',status='confirmed',sequence=0,attachments=[]))
seeds={'notes':dict(account_id=accounts['notes'],owner_person_id='morgan',notes=notes), 'mail':dict(account_id=accounts['mail'],owner_person_id='morgan',address='morgan@bridge.example',messages=mail), 'messages':dict(account_id=accounts['messages'],owner_person_id='morgan',messages=messages,conversations=conversations), 'calendar':dict(account_id=accounts['calendar'],owner_person_id='morgan',calendar_id='morgan-personal',timezone='America/New_York',events=events)}
record_keys={'notes':'notes','mail':'messages','messages':'messages','calendar':'events'}
for name,seed in seeds.items():
    folder=workspace/name;write(folder/'seed.json',seed)
    write(folder/'binding.json',dict(people=people,accounts=[dict(app_id=a,account_id=acct,owner_person_id='morgan') for a,acct in accounts.items()],objects={a:[r['id'] for r in seeds[a][record_keys[a]]] for a in seeds}))
    appdir=repo/('examples/apps/'+name if name in ['mail','calendar'] else 'apps/'+name)
    toolnames=[t['name'] for t in read(appdir/'tools.json')]
    profile=dict(allow=toolnames,constraints={});write(folder/'policies.json',dict(scenario=profile,sandbox=profile))
    dataset=read(repo/'apps/notes/contribution/dataset.json');dataset.update(dataset_id='morgan-'+name,description='Original fictional Morgan context for approved task #227; no copied private records.',expected_counts=dict(records=len(seed[record_keys[name]]),assets=0))
    write(folder/'dataset.json',dataset);write(folder/'catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='morgan-'+name,app_id=name,dataset_ref='dataset.json',assets=[],extensions=[]))
    (folder/'assets').mkdir(exist_ok=True);(folder/'assets/.gitkeep').write_text('')
meta=dict(schema='pale.workspace-meta/0.1',snapshot_id='apprentice-shift-bridge-initial',start_kind='initial',simulated_time='2026-11-30T09:00:00-05:00',timezone='America/New_York',runtime=dict(release='1.6.0',core_api='1.2.0',registry='apps.registry.json'),apps=[dict(app_id=a,version=v,account_id=accounts[a],dir=a,**({'task_app':dict(path='environment/task-apps/bridge',version=v)} if a=='bridge' else {})) for a,v in versions.items()],agent_state=None,restore='Fresh built state per rollout; no checkpoint start.')
write(workspace/'meta.json',meta)
history=[dict(app='notes',id=r['id'],at=r['created_at']) for r in notes]+[dict(app='mail',id=r['id'],at=r['received_at']) for r in mail]+[dict(app='messages',id=r['id'],at=r['received_at']) for r in messages]
write(package/'demo/apprentice-shift-bridge/evidence/history-coverage.json',dict(status='generated; live import is checked separately',ordinary_records=len(ordinary_notes)+len(ordinary_mail)+len(ordinary_messages),decisive_history_records=4,history_records=len(history),distinct_local_dates=len(set(r['at'][:10] for r in history)),history=history,source_sha256={str(p.relative_to(package)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(workspace.glob('*/seed.json'))},excluded='Calendar contains five already-known future work appointments; their event dates do not count as past interaction dates. Bridge supplies the fifth decisive record: the current roster.',coverage_rationale='This task covers the documented February–November change in work/training priorities. No filler records were added to reach 300 dates.'))
print({k:len(v[record_keys[k]]) for k,v in seeds.items()})
