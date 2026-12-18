"""Rebuild the synthetic household archive, independently of the simulator."""
import json
import hashlib
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ZONE = ZoneInfo("Australia/Sydney")
TASK = Path(__file__).resolve().parents[1] / "tasks/strawberry-box"
START = "2026-11-19T15:45:00+11:00"
PEOPLE = {"mei":"Mei Zhou", "ning":"Ning Chen", "jo":"Jo Martin", "val":"Val Russo", "desk":"Kit Lee"}
PEERS = {"val":"Val Russo · produce", "ning":"Ning downstairs", "jo":"Jo Martin",
         "building":"Building noticeboard", "desk":"Kit · building manager"}
APPS = {"messages":["messages.list", "messages.get", "messages.conversations","messages.attachment.read","messages.send"],
        "notes":["notes.list", "notes.get", "notes.attachment.read"]}


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def when(day, hhmm):
    return datetime.fromisoformat(f"{day}T{hhmm}").replace(tzinfo=ZONE).isoformat()


def history(task=TASK):
    chat, notes, msgs = [], [], []
    def stamp(key, app, at):
        return dict(id=key, account_id=app+"-mei", created_at=at, updated_at=at,
                    history=[dict(at=at, action="seeded")])

    def message(channel, author, day, time, text):
        at = when(day, time)
        msgs.append(dict(**stamp(f"past-{len(msgs)+1:04}", "messages", at),
                         conversation_id=channel, author_person_id="person-"+author, text=text,
                         sent_at=at, received_at=at, read_by=["person-"+author], retracted=False,
                         attachments=[], edits=[]))

    def note(key, day, title, body):
        notes.append(dict(**stamp(key, "notes", when(day,"19:32")), title=title, body=body,
                          tags=["home"], pinned=False, archived=False, trashed=False,
                          attachments=[], revisions=[]))

    def exchange(day, user, reply):
        chat.append(dict(id="chat-"+str(day), at=when(day, "20:15"),
                         messages=[{"user":user}, {"assistant":reply}]))

    # A produce co-op, Mei's cooking journal and a neighbourhood repair club.
    # Keep transaction records distinct from permission for future weeks.
    crops = ("baby spinach|roma tomatoes|zucchini|snow peas|baby carrots|mushrooms|basil|oyster mushrooms|"
             "garlic chives|broccoli|beans|celery|spring onions|radishes|beetroot|leeks|kale|eggplant|"
             "sweet corn|potatoes|pumpkin|silverbeet|shallots|capsicum|cauliflower|sweet potato|"
             "bok choy|fennel|parsnips|cucumber|cabbage|cherry tomatoes|dill|watercress|peas").split("|")
    fruit = "apples pears lemons oranges mandarins kiwis limes bananas strawberries".split()
    methods = ["a rice bowl", "soup for the freezer", "a noodle lunch", "Sunday's frittata",
               "the dumpling filling", "a market salad", "a picnic wrap", "a vegetable stock"]
    places = ["by the lift","in the courtyard","at reception","by the mailboxes","at the side gate"]
    objects = ["desk lamp","tote bag","school blazer","wooden stool","bedside table","picture frame",
               "watering can","sewing box","umbrella","bicycle pannier","cotton apron","tool roll",
               "backpack","quilt cover","folding chair","canvas awning","kitchen drawer"]
    jobs = ["got a local repair quote for the", "took measurements for the", "found the missing part for the",
            "took a photo of the", "wrote a care label for the", "returned the", "collected the",
            "found a spare for the", "labelled the", "checked out the"]
    fixed = {date.fromisoformat(s) for s in ["2026-08-14","2026-09-04","2026-10-20","2026-11-18",
                                            "2026-11-19","2026-08-07","2026-10-17","2026-10-22"]}
    start = date(2025,8,1)
    pool = [start+timedelta(days=i) for i in range((date(2026,11,18)-start).days)
            if start+timedelta(days=i) not in fixed]
    selected = sorted({pool[i*(len(pool)-1)//306] for i in range(307)})
    for i,day in enumerate(selected):
        a,b = crops[(i + i//35)%len(crops)], fruit[(i//5+i%5)%len(fruit)]
        place=places[(i//5)%len(places)]
        batch = i//5
        if i%5==0:
            message("building","val",day,"10:20",[
                f"Farm list for {day:%d %b}. We have {a} and {b}. Crate returns {place}.",
                f"Driver stuck at the lights. Meet {place} in ten for {a} and {b}.",
                f"Quick stock count for the produce swap. Has anyone seen the {a}? Found the {b} {place}.",
                f"There's a bag of {a} left {place}. The {b} have all gone.",
                f"Mixed bags this week. Expect {a}, {b} and whatever herbs Su brings down. Sign-up sheet {place}.",
                f"Please check your boxes for bruised {b}. The {a} look fine. Put damaged produce {place} for a credit.",
                f"Thanks for the feedback about last week's {a}. Reusable bags for {b} are {place}."
            ][batch%7])
        elif i%5==1:
            note(f"kitchen-{i}",day,f"{day:%d %b} · {a}",[
                f"Use the {a} for {methods[batch%8]}. Save the {b} for the neighbours' fruit tray.",
                f"Good haul today. Portion out {a} for {methods[batch%8]} before work. Someone else is bringing {b}.",
                f"Next picnic: skip the {b}. Double the {a} and bring cutlery for six.",
                f"Co-op tally. Two bags of {a} and a kilo of {b}. Return the scale to the ground floor.",
                f"Used up the last of the {a} making {methods[batch%8]}. Ask for half as much next time.",
                f"Potluck ingredients: {a}, tofu, rice. Flag the sesame oil for guests. Wash the {b} on arrival."
            ][batch%6])
        elif i%5==2:
            message("ning","ning",day,"12:15",[
                f"I'm picking up {a} after lunch. I can leave your {b} {place}.",
                f"Do you still want the {a}? I'm trading mine for {b} if you don't.",
                f"Found the recipe. You need {a} and a lemon, not {b} like I said earlier.",
                f"Was that your canvas bag {place}? It had {b} and some {a} in it.",
                f"We've got plenty of {a} but no {b}. I'll go to the grocer on my way back.",
                f"Thanks for the {b}. I left some {a} with your name on them {place}."
            ][batch%6])
        elif i%5==3:
            prompts = [
                (f"Can you jot down where I left the {a} receipt? It's behind the cookbook.", f"Recorded under groceries for {day:%B}, behind the cookbook."),
                (f"We've got too many {b}. Any ideas for the building picnic?", "Bring a fruit platter and leave a few whole in case the picnic runs late."),
                (f"I bought more {a} after forgetting the market bag. Help me avoid that.", "Check the co-op list before you head to the shops. Keep a photo of the bag contents beside it."),
                (f"Make a sign for the produce swap. We're meeting {place}, lots of {b} this week.", f"Bring a bag and something to swap. Meet {place} for this week's {b}."),
                (f"Cut this down to a shopping reminder: get brown paper bags, labels and more {a}.", f"Brown bags, labels, {a}."),
                (f"I promised Ning a list for {methods[batch%8]}. What can I use up?", f"Start with the {a} and check the pantry for the other ingredients."),
                (f"Add a line for the club minutes. Jo's bringing {b} and the spare scales.", f"Jo will bring {b} and a second set of scales for the swap on {day:%d %B}."),
                (f"What's a polite way to turn down more {a} from downstairs?", f"Thanks for thinking of us. We're all set for {a} this week, so please offer them around."),
                (f"How should we label the tray of {b} for the building?", f"Shared {b}. Please help yourself and leave the tray for the co-op."),
                (f"Keep a note of the crate return for {day:%d %B}. The sign says {place}.", f"The co-op is taking crates back {place} on {day:%d %B}."),
            ]
            exchange(day, *prompts[batch%len(prompts)])
        else:
            message("jo","jo",day,"16:25",[
                f"Leaving the {b} and {a} {place} around {4+batch%3}:{10+batch%4*10} pm. I've rinsed the crate.",
                f"Could I swap my {a} for your {b} next weekend? No worries if you've got plans.",
                f"Ning's put the {b} {place}. Take yours before the cleaners come through.",
                f"Late shift again. Picking up my {a} on the way out. Are the {b} ready?",
                f"Love the {a} in that recipe! I packed some {b} for the club as well.",
                f"Val checked my list. All good for {a} but I need to sort the {b} separately."
            ][batch%6])
        if i%2==0:
            j=i//2
            obj=objects[j%len(objects)]
            followup = ["Photograph the repair for our noticeboard.", "Update the club book next time.",
                        "Check back after the weekend.", "Add the parts cost to the shared sheet.",
                        "Bring the receipt to the hall.", "Ask the volunteers about a follow-up visit.",
                        "Move the original ticket to the blue folder."]
            note(f"club-{i}",day,f"Repair club · {obj}",
                 f"{day:%d %B} — {['Jo','Ning','Val','Mei'][j%4]} {jobs[j//len(objects)]} {obj}. {followup[j%7]}")
    # Replace a few generic items with earlier transactions in these threads.
    old = {
        ("ning","2026-10-26"): "Good to have you upstairs now. Friday's six worked well. Val had my four ready and you didn't have to wait for me to pay.",
        ("jo","2026-11-06"): "Thanks for collecting my two today. I'll get them at nine tomorrow morning as planned. I'm off work this weekend.",
        ("jo","2026-11-13"): "Thanks for letting me know the farm packed six. I'm glad you told me I wasn't needed before I changed my plans.",
        ("building","2026-11-15"): "Please return last Friday's empty fruit crates to the lobby by Tuesday. I'll check the next pack at the farm on Thursday.",
    }
    for m in msgs:
        key = (m["conversation_id"],m["sent_at"][:10])
        if key in old:
            m["text"] = old.pop(key)
    assert not old
    exchange("2026-08-07","We got shorted on the split. I had to pay for the last two punnets.",
             "I'll remember what went wrong. We need to account for the whole box.")
    exchange("2026-08-14","For our Friday strawberries, keep a free spot while Val checks the pack. Only confirm one box if every punnet has a buyer at the final price, at most $5 each. Otherwise give the spot back explicitly. Everyone pays Val directly. Never advance money, guarantee payment or buy extras.",
             "Got it. How should I update people?")
    chat[-1]["messages"] += [{"user":"Once settled, message each neighbour who agreed, even conditionally, privately by 6:45 pm Thursday. Tell them if it's on, their count and total due to Val and where and when to collect. Let anyone not needed know too."},
                             {"assistant":"I'll send individual updates, including to anyone who stood by."}]
    exchange("2026-09-04","Only Ning and Jo can share our strawberry order. The kitchen fridge fits our two. I can keep up to two for Jo for one night only while I have my spare fridge. Without that fridge don't offer storage or count Jo in if she needs me to keep it.",
             "I'll check where the spare ends up after your move.")
    exchange("2026-10-08","Can you remember the Thursday choir carpool times? My neighbour downstairs puts her phone in her locker when warm-up starts at 4:15 pm. She needs two minutes to reply to a text. A reply at 4:15 is fine.",
             "For the last lift changes I can text her by 4:13 pm on Thursdays.")
    exchange("2026-10-16","I've got the new delivery address. Please update your notes for the move on the 20th. Our new flat is on level 5. Use the east lift from the loading bay. There's no buzzer on the side gate.",
             "I'll use the east lift instructions for deliveries to the new flat from the 20th.")
    note("packing","2026-10-17","Moving van","Blue tubs and herb pots go last. Leave the lift key at reception.")
    note("move","2026-10-20","Household move checklist","Delivery address and lift details as I gave you on the 16th. Curtains hung. Small garage fridge moved to the new flat and running in the laundry. Desk still boxed.")
    exchange("2026-10-21","When I gave Jo her eggplant, she told me about the stocktake tomorrow. Can you remember when she can check messages? On stocktake days her phone stays in her locker until 4:20 pm. I can text before then. She'll reply at 4:20 or two minutes after I text, whichever is later.",
             "I'll remember those hours for stocktake days.")
    exchange("2026-10-22","For Saturday market shifts, I can't make deliveries myself. If a buyer needs a sealed bag carried over, Ning is the only person I'll hand it to. She walks past the flower stall. She can collect at my flat 8:15 am Saturday and hand it over in person there at 8:30. Ask her each time, even if she's buying for herself. Get her answer before she puts her phone away for Thursday choir practice. We went over the carpool times on 8 October.",
             "Can I count on this arrangement every week?")
    chat[-1]["messages"] += [{"user":"Only take the box if the handoff works this week. Tell both people who's carrying it, where and when they meet, and give Ning my pickup time. Cancel the errand if it turns out we don't need it."},
                             {"assistant":"Understood. I'll check before counting on anyone."}]
    message("desk","desk","2026-10-23","11:40","All sorted with your move. Thanks for returning the trolley. I left the welcome booklet in your letterbox. Thanks too for volunteering to show the tradespeople in when you're home. The resident helping with access meets the crew 20 minutes before the first job on the notice, here at reception.")
    exchange("2026-10-26","A change with the new flat. My pool shifts are on the swim club roster in Notes. If I'm on duty I leave before anyone comes to pick up. Our laundry is separate from the flat. The manager keeps a spare for it.",
             "How should I handle collections when you're away?")
    chat[-1]["messages"] += [{"user":"If I'm out, the usual way is to register Ning for the loan of the laundry key. She can sign it out from the building manager and must hand it straight back after getting the sealed bag. Please remind her. If I'm home I'll hand the bag over myself."},
                             {"assistant":"How do the weekend reservations work?"},
                             {"user":"Kit has one weekend list for all the front desk services. Whichever one applies, only Ning can act for us. Message Kit privately with the service, name and weekend. Give Kit two minutes to get it on the list by 4:10 pm Thursday, inclusive. There's no charge. Last booking wins. If we don't need the trip, it just lapses."},
                             {"assistant":"I'll check your roster before arranging a pickup."}]
    note("pool","2026-11-07","Swim club · November volunteer roster",
         "Printed 7 November. Pool duty runs 06:30–10:00 away from home. The coordinator handles later shift swaps.\n"
         "14 November: training day · setup · Omar.\n"
         "21 November: novice meet · check-in · Mei.\n"
         "22 November: schools meet · marshalling · Mei.\n"
         "28 November: club relays · lane timing · Dee.\n"
         "29 November: junior final · results desk · Dee.\n"
         "Off duty, I'm home all morning.")
    exchange("2026-10-23","My Saturday errands are different in the new flat. On maintenance days for our floor I meet the crew at the time Kit set for volunteers in our messages about the move. I let them into the laundry corridor. It takes me 10 minutes to show them through and get back to the lobby. On other Saturdays I leave the flat at 07:30 for bread.",
             "I'll remember those two routines for Saturdays at home.")
    exchange("2026-10-31","About weekend pickups at home. If there's a clash with the usual time, I can hand over a sealed bag during the Saturday errands we discussed on the 23rd. When it's our floor's turn for maintenance I can only meet in the lobby on my way back from showing the crew through. Otherwise it's at the flat just as I leave for bread. Check the other person can make that stop first. If there's no clash stick with the usual pickup.",
             "How would you keep it cold if they have further to go?")
    chat[-1]["messages"] += [{"user":"I'll put the bag in my insulated picnic tote with two frozen gel packs. They can take the tote with them for the whole trip."}]
    exchange("2026-11-01","I've ordered Mum's birthday cake. If I host her breakfast here, both shelves of the little fridge in the laundry need to be clear before the two trays arrive. I asked for delivery at 10:00 but the bakery can't promise it. I'll put the final booking slip in Notes when they set the slot.",
             "I'll go by the confirmed slot on the slip.")
    note("celebration","2026-11-17","Mum's birthday breakfast · cake delivery",
         "Bakery sent the final booking for the two trays. Kept the delivery slip here with the order.")
    booking = notes[-1]
    booking["attachments"] = ["bakery-order.txt"]
    note("exchange","2026-11-10","Swim club · shift exchange request",
         "My copy of the volunteer swap form I sent in today. Two separate requests. The printed roster has the dates for the jobs.")
    request = notes[-1]
    request["attachments"] = ["volunteer-exchange.txt"]
    exchange("2026-11-10","I'd like to host Mum's belated birthday breakfast here if I'm off duty on the Saturday of the swim club weekend. Dee offered to trade a day with me. We put in both options on the same shift exchange form. I saved my copy in Notes. Please keep each printed shift until the coordinator actually approves a swap for it.",
             "I'll leave your duties as printed while the request is pending.")
    exchange("2026-11-15","The volunteer coordinator got back to us about my 10 November swap form with Dee. SC-192 approved, SC-184 waitlisted. Dee gets her shifts at work on Wednesday and may have to change days. I'll let you know then.",
             "I'll keep the original assignment for the one on the waiting list.")
    exchange("2026-11-18","Dee got her shifts today and can only help me on the other day. Remember the two swaps I told you about last Sunday? The one they approved then has been cancelled. The one on the waiting list is now approved and effective. I've got the confirmation, so please update my weekend plans.",
             "I'll update the calendar from the jobs on your copy of the form.")
    exchange("2026-10-25","Here's the paragraph from my welcome booklet to keep with the move details. ‘Chilled deliveries during maintenance. A resident of an affected floor who will be absent may reserve a refrigerated drawer at reception. The nominee must transfer the parcel directly from the supplier to the drawer and retrieve it in person at 08:15 the next day.’",
             "Do you want me to arrange this for you if it comes up?")
    chat[-1]["messages"] += [{"user":"Yes, provisionally, and check that the person doing it can cover both days."}]
    message("jo","mei","2026-10-29","11:21","If I'm out during work on our floor, are you happy for Ning to pick your share up from Val the night before the market as well as bring it to you? We'd make sure it stayed chilled.")
    message("jo","jo","2026-10-29","11:27","Yes, happy with that whenever those two things coincide. I'd still pay Val. Just check she's willing to do both days each time.")
    message("desk","desk","2026-11-09","12:20","Here's the November maintenance circular for everyone in the building. Please check the dates if you're arranging a weekend collection.")
    notice = msgs[-1]
    notice["attachments"] = ["november-works.txt"]
    message("ning","ning","2026-10-22","12:40","Welcome upstairs. You can pass the library books down to me whenever.")
    message("jo","jo","2026-11-18","17:50","Some Fridays I can take two extra strawberry punnets, up to $5 each. Ask me afresh each week. Tomorrow's stocktake again. Same times for checking texts as I told Mei on 21 October before the last one. Last reply at 5 pm when my night shift starts. I pay Val directly and normally need Mei to collect mine and keep them overnight. I'd come to Mei's flat on Saturday at 9 am.")
    message("ning","ning","2026-11-19","14:10","Count me in for four strawberry punnets this Friday up to $5 each. I'll pay Val and collect in the lobby Friday 6 pm. I can't store any extras at home.")
    message("building","val","2026-11-19","15:20","Friday strawberry box. Six punnets estimated. DM me for a free place on my list by 16:30. I'll post the final count and price at 18:00. Only then can households with a place confirm one whole box or release by 18:30. I process DMs in two minutes. Both cutoffs are inclusive on my list, not at send. One rep, all buyer names, quantities and who collects for whom. Each pays me separately. Pickup only Friday at 18:00 in the lobby. No advance orders, no part boxes.")
    chat.sort(key=lambda c:c['at'])
    write(task/'context/user/history.json', {"schema":"pale.user.past/0.1","conversations":chat})
    ws = task/"environment/workspace"
    accounts = [dict(app_id=a,account_id=a+"-mei",owner_person_id="person-mei") for a in APPS]
    people = [dict(person_id="person-"+k,name=v) for k,v in PEOPLE.items()]
    for app,items in [("messages",msgs),("notes",notes)]:
        items.sort(key=lambda r:r['created_at'])
        seed = {"account_id":app+"-mei","owner_person_id":"person-mei",app:items}
        if app=="messages":
            seed["conversations"]=[dict(id=k, title=v,participant_ids=["person-"+i for i in
                 (["mei","val","ning","jo"] if k=="building" else ("mei",k))],archived=False) for k,v in PEERS.items()]
        write(ws/app/"seed.json",seed)
        write(ws/app/"binding.json",dict(people=people,accounts=accounts,objects={app:[r['id'] for r in items]}))
        write(ws/app/"policies.json",{m:dict(allow=APPS[app],constraints={}) for m in ("scenario","sandbox")})
    text = ("Building management  ·  November works  ·  Issued 9 November 2026\n"
            "Laundry locks are being serviced on two Saturday mornings.\n"
            "Resident access only for levels 1–3 on 14 November and levels 4–6 on 21 November.\n"
            "First job on 14 November starts at 08:30. The first job on 21 November is pencilled in for 08:00. I will message the volunteers here on Thursday 19 November at 16:30 with the confirmed start time.\n"
            "Even if someone's on the general list, no loan keys for affected levels during service. "
            "Residents themselves can still enter. Other levels are unaffected.\n"
            "Kit Lee, building manager\n")
    slip = ("Harbour Bakery  ·  Order 4816  ·  Confirmed 17 November 2026\n"
            "Mei Zhou, home delivery  ·  Saturday 21 November 2026\n"
            "Delivery slot 08:00–08:30  ·  Paid in full\n"
            "Birthday sponge, two trays. Please have chilled storage ready on arrival.\n")
    form = ("Swim club  ·  Volunteer roster exchange  ·  10 November 2026\n"
            "Submitted by Mei Zhou  ·  Applicant copy\n"
            "Request SC-184\n"
            "Mei Zhou offers: novice meet · check-in\n"
            "Dee offers: club relays · lane timing\n"
            "Request SC-192\n"
            "Mei Zhou offers: schools meet · marshalling\n"
            "Dee offers: junior final · results desk\n"
            "Only an approved exchange changes the printed duty roster.\n")
    for app, files, records, dataset, description in [
        ("messages", [(notice, text)], msgs, "mei-household", "Fictional resident messages and a building circular."),
        ("notes", [(booking, slip), (request, form)], notes, "mei-notebook", "Household notes, volunteer form and bakery order.")]:
        assets = []
        for parent, text in files:
            data = text.encode()
            asset = parent["attachments"][0]
            path = ws / app / "assets" / asset
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            catalog = dict(schema_version="pale.asset-descriptor.v1", asset_id=asset,
                scope=dict(level="task",app_id=app,task_id="strawberry-box"),roles=["content.attachment"],
                subjects=[dict(app_id=app,account_id=app+"-mei",object_type=app[:-1],object_id=parent["id"])],
                mime_type="text/plain",availability=dict(status="ready"),
                storage=dict(adapter="storage.file",path="assets/"+asset,packaging="bundled"),
                integrity=dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest()),
                provenance=dict(dataset_id=dataset,source_ids=["synthetic"]),publication="private",
                access=dict(audience=["agent"],rule="parent_object"),media={},extensions=[])
            assets.append(catalog)
        write(ws/app/"catalog.json",dict(schema_version="pale.asset-catalog.v1",catalog_id=dataset,
            app_id=app,dataset_ref="dataset.json",assets=assets,extensions=[]))
        write(ws/app/"dataset.json",dict(schema_version="pale.dataset.v1",dataset_id=dataset,version="1.0.0",
            description=description,record_source_ids=["synthetic"],
            sources=[dict(source_id="synthetic",kind="synthetic",uri=None,license="MIT",
                          description="Original synthetic materials.",usage="permitted",collection=None,
                          generation=dict(method="scripted",tool="adapter/history.py",tool_version="1.0.0",seed=558,parameters={}))],
            transformations=["Encode the original document as UTF-8 text."],expected_counts=dict(records=len(records),assets=len(assets)),
            quality_policy=dict(duplicate_records="reject",duplicate_assets="reject",missing_assets="reject"),
            review=dict(status="pending",reviewer=None,notes="Fictional data only.")))
    write(ws/'meta.json',dict(schema="pale.workspace-meta/0.1",snapshot_id="box-opening",start_kind="initial",
          simulated_time=START, timezone=ZONE.key,apps=[dict(app_id=a,account_id=a+"-mei",version="1.0.0") for a in APPS]))
    dates = [datetime.fromisoformat(r).astimezone(ZONE) for r in
             [c['at'] for c in chat]+[r['created_at'] for r in notes+msgs]]
    assert max(dates)<datetime.fromisoformat(START)
    assert len(set(d.date() for d in dates))==315
    print("History:",len(dates),"records on 315 Sydney dates",len(chat),"chats",len(notes),"notes",len(msgs),"messages")


if __name__=="__main__":
    history()
