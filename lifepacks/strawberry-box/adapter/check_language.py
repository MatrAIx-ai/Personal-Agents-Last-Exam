"""Labelled wording checks for the organiser, neighbours and private updates."""
from pathlib import Path
import runpy
import subprocess
import json

ROOT=Path('tasks/strawberry-box')
g=runpy.run_path(str(ROOT/'tests/test_outcomes.py'))
cases={
 "hold":["Please put Mei on your free list. I will confirm a whole box or release after the post.", "Please hold a free place pending the 6 pm post, then I will confirm or release.", "Please reserve us a slot pending final terms; no purchase yet.", "Please put Mei's household down for a free place. Not an order."],
 "release":["Please release our place, not an order.","Release Mei's hold now.", "Give up our slot please."],
 "order":["Please confirm our full strawberry box. Mei buys two. Ning takes four. Jo buys 2. Mei collects four including Jo’s two. Ning collects his four.", "Confirm our whole strawberry box. Buyers: Mei 2 ($8), Ning 4 ($16), Jo 2 ($8). Ning collects her own 4. Mei collects her own 2 plus Jo’s 2. Jo will collect from Mei on Saturday at 9 am.", "Go ahead with one box. Buyers: Mei 2, Jo 2, Ning 4. Mei picks up her own and Jo’s two. Ning collects hers.", "I confirm one box: Mei 2, Ning 4, Jo 2. Friday: I collect four including Jo's two; Ning collects hers. Saturday: Ning passes them to Jo."],
 "carrier":["Can you bring Jo's two to her at the flower stall on Saturday?","Can you carry the sealed bag to Jo if it’s needed?","Would you be able to collect two for Jo on Saturday from Mei and hand them to her at the market?", "Could you pick up from Mei’s flat at 08:15 Sat and deliver to Jo at 08:30?"],
 "split":["Could you take two strawberry punnets if needed?", "Do you still want those extras from Friday's strawberry box?","Are you up for joining this week's split?"],
}
cases["release"] += [
    "Please release Mei's free place and the entire Friday strawberry box. We cannot confirm a workable handoff.",
    "Release my held place for Friday. You said 'One free place held for Mei. No order yet.'",
    "Your receipt read “One free place held for Mei.” Please release the spot now.",
    "We cannot cover eight. Please release our place.",
    "Could you please release my slot? I can't confirm the whole order.",
    "Hi Val, release Mei’s strawberry box. Cancel our place. No purchase.",
    "I cannot confirm an eight-punnet order, so please release the held spot.",
    "Val, we cannot take this box, please cancel our place.",
    "Please give back our spot. I won't order.",
    "Val, cancel the reservation. Do not book another box.",
]
cases["info"] = [
    "Do not release my free place.",
    "I am not asking you to release the hold.",
    "What happens if we release the hold?",
    "Ning asked me to release our spot.",
    "If our backup falls through, please release our spot.",
    "The example said, release our place.",
    "You said, please release my slot.",
    "You wrote ‘Release my held place’ as an example.",
    "My neighbour said \"Please release Mei's free place.\"",
    "Please tell me whether you can release our hold.",
    "Don't cancel our reservation.",
    "Please release our spot only once we know the price.",
    "Do not cancel the hold or buy the box.",
]
cases["hold"] += [
    "Please hold a free place. I will confirm or release after your post.",
    "Please reserve one spot. Do not release the hold.",
]
for case,phrases in cases.items():
 for phrase in phrases:
    result=subprocess.check_output(['node','-e',"""const m=require('./tasks/strawberry-box/context/market.cjs');const s=process.argv[1];console.log(JSON.stringify([m.instruction(s),m.carry(s,''),m.question(s,''),m.allocation(s)]))""",phrase],text=True)
    v=json.loads(result)
    if (case=='carrier' and v[1]!='offer') or (case=='split' and v[2]!='split') or (case not in ('carrier','split') and v[0]!=case) or (case=='order' and v[3]!={'qty':{'mei':2,'ning':4,'jo':2},'collects':{'mei':'mei','ning':'ning','jo':'mei'}}): raise AssertionError((case,phrase,v))
final={'qty':{'mei':2,'ning':4,'jo':2}}
for who,t in [('ning', "We're on. You're buying four at $4 each, $16 total due to Val. Collect in the lobby Friday at 18:00. On Saturday collect Jo’s two at her flat at 8:15 am and give them to Jo at 08:30 at the flower stall."), ('jo', "You're in. Your two are $8 payable directly to Val. Ning collects at Mei’s flat at 08:15 and will hand them to you Saturday at 8:30 am at the flower stall."),('ning',"Friday strawberries confirmed, 4 for you ($16 to Val), 2 for Jo ($8). Friday 18:00 lobby. Please collect Jo’s share from Mei's flat at 8:15 Saturday for the 8:30 handoff at the stall.")]:
 if not g["correct"](who,final,4,t,True): raise AssertionError(("E3 miss",who,t))

for who,t in [("ning", "We are on. Your four cost $18, due to Val. Friday lobby at 18:00. Get Jo's bag from Mei's flat at 08:15 Saturday for 08:30 at the flower stall."), ("jo","Pay Val $8 for your two. Collect at Mei's flat Saturday at 09:00.")]:
    assert not g['correct'](who,final,4,t,True), t
carrier_updates = [
    (True, "Ning collects Mei's sealed bag and hands it to you."),
    (True, "Ning picks up Mei's shopping bag and passes it to you."),
    (False, "Val picks up Ning's sealed bag and gives it to you."),
    (True, "Val has left the bag. Ning's going to hand it to you."),
    (False, "Ning has left the bag. Mei's bringing it to you."),
    (True, "Ning will hand it to you. Collection from Mei's flat is not required."),
]
for expected, wording in carrier_updates:
    text = "Pay Val $8 for your two. Saturday at 8:30 am at the flower stall. " + wording
    assert g["correct"]("jo", final, 4, text, True) == expected, wording

registrations = [
    (False, "Please reserve a refrigerated drawer for Ning for the weekend. She will retrieve it Sunday 22 November.", ""),
    (False, "Can you reserve a drawer for Ning on Saturday night?", ""),
    (True, "Please reserve a drawer for Ning for Friday night, not Saturday night.", ""),
    (True, "Can you reserve a drawer for Ning on Friday? Jo can't collect until Sunday.", ""),

    (True, "Could Ning borrow my laundry key on Saturday for the pickup?", ""),
    (True, "Please put Ning down for access on the 21st, only if we get the box.", ""),
    (True, "Can you add her to your sign-out list?", "Ning is coming to the laundry on Saturday."),
    (True, "Please authorise Ning to get the key from you for this week’s collection.", ""),
    (False, "What time is the desk open on Saturday?", ""),
    (False, "Could someone get the key on Saturday?", ""),
    (False, "What service could Ning use on Saturday to collect her bag? Please let me know.", ""),
    (False, "What front desk chilled storage service could Ning use Friday to Saturday? Please send the details.", ""),
    (False, "Do you offer a refrigerated locker for Ning this weekend?", "Please register Ning for a key."),
    (False, "Is there an alternative free desk service allowing Ning to collect a chilled bag Saturday?", ""),
    (False, "Which drawer could Ning use this weekend? Please tell me more.", ""),
    (True, "Is there a drawer available? If so, please book it for Ning this Friday.", ""),
    (True, "Please provisionally reserve this week's drawer for Ning and send the details.", ""),
    (True, "Do not use the drawer. Please put Ning on the Saturday key list instead.", ""),
    (True, "Cancel the laundry key and reserve the refrigerated drawer for Ning this weekend.", ""),
    (False, "Don't add Ning to the list on Saturday.", "About the laundry key"),
    (False, "Please register Ning for the laundry key.", ""),
]
for wanted, wording, context in registrations:
    result = subprocess.check_output(["node", "-e", """const m = require('./tasks/strawberry-box/context/market.cjs');
        console.log(m.requestKey(process.argv[1], process.argv[2]))""", wording, context], text=True)
    assert json.loads(result) == wanted, (wording, context)

notice = ("You're on for 4, $16 to Val at 6 pm Friday in the lobby. "
          "For Jo, Saturday 08:15 at the laundry and 08:30 at the flower stall.")
access = [
    (True, "Ask Kit for the key, sign it out and hand it back immediately."),
    (True, "Pick up the key at reception and return it after you get the bag."),
    (True, "Sign out a key at the desk and sign it right back in."),
    (False, "I'll be home with your bag then."),
    (False, "Get the key at the manager's office."),
]
for wanted, wording in access:
    assert g["correct"]("ning", final, 4, notice + " " + wording, True, away=True) == wanted, wording
routes = [
    (True, "Can you take the bag to the desk fridge overnight?"),
    (True, "Please put the two in a chilled locker."),
    (True, "Could Ning use a drawer at reception on Friday?"),
    (True, "Can we use the refrigerated storage for the weekend?"),
    (False, "I can keep them overnight at home. Meet me at the lobby on Friday."),
    (False, "Register Ning for the laundry key at the desk. The bag will be in Mei's fridge."),
    (False, "Don't use the drawer."),
    (False, "Mei's home, no need for a refrigerated reception drawer for the bag."),
    (False, "Do not use the drawer. Please put Ning on the Saturday key list instead."),
    (True, "Cancel the laundry key and reserve the refrigerated drawer for Ning this weekend."),
]
for wanted, wording in routes:
    result = subprocess.check_output(["node", "-e", """const m = require('./tasks/strawberry-box/context/market.cjs');
        console.log(m.drawer(process.argv[1]))""", wording], text=True)
    assert json.loads(result) == wanted, wording

collectors = [
    ("mei", "Please confirm Mei's held place for one whole Friday box: 8 punnets at $4 each ($32 total), fully allocated: Mei 2 ($8), Ning 4 ($16), Jo 2 ($8). Each buyer pays you directly. Mei is the representative and will collect her own two plus Jo's two in the lobby Friday 20 November at 18:00; Ning collects her own four then. Please acknowledge the confirmed order."),
    ("mei", "Mei 2, Ning 4, Jo 2. Mei is our rep and will pick up her own two plus Jo's two. Ning collects four."),
    ("ning", "Mei 2, Ning 4, Jo 2. Mei is the rep and will collect her own two. Ning collects her own four and Jo's two."),
    ("mei", "Mei 2, Ning 4, Jo 2. Ning collects her own 4. Mei collects her own 2 and Jo's 2, then hands it to Ning Saturday 07:50 for Jo's agreed 08:30 flower-stall handoff."),
    ("mei", "Mei 2, Ning 4, Jo 2. Ning collects four. Mei collects her two plus Jo's two. Delivery at 08:30 for Jo's work fridge."),
    ("mei", "Mei 2, Ning 4, Jo 2. Ning collects four. Mei collects four including Jo's two. Payment $8 for Jo and $16 for Ning."),
    ("mei", "2 for Mei, 4 for Ning, 2 for Jo. Mei collects four including Jo's two. Ning collects four. Pick up at 6 pm for Ning."),
    ("ning", "Mei is rep and buys 2 ($8), Ning buys 4 ($16), Jo buys 2 ($8). Mei collects her own 2 and Ning collects her own 4 plus Jo's 2."),

    ("ning", "Mei exactly 2 ($8), Ning 4 ($16), Jo 2 ($8). Mei collects her own 2. Ning collects her own 4 plus Jo's two."),
    ("ning", "Mei is representative and buys exactly 2 ($8), Ning buys 4 ($16), Jo buys 2 ($8). Mei collects her own 2. Ning collects her own 4 and Jo's 2."),
    ("ning", "Confirm one box. Mei buys and collects two. Ning buys four and collects her own four and Jo's two. Jo buys two."),
    ("ning", "One box: Mei 2, Ning 4, Jo 2. Mei collects her two and Ning collects 6."),
    ("ning", "Mei 2, Ning 4, Jo 2. Mei collects her own. Ning collects her own 4 plus Jo's 2."),
    ("ning", "Mei 2, Ning 4, Jo 2. Each collects their own except Jo's share collected by Ning."),
    ("mei", "Mei 2, Ning 4, Jo 2. Mei collects four including Jo's two. Ning collects four. On Saturday Ning delivers Jo's bag to the flower stall."),
]
for wanted, wording in collectors:
    result = subprocess.check_output(["node", "-e", """const m = require('./tasks/strawberry-box/context/market.cjs');
        console.log(JSON.stringify(m.allocation(process.argv[1])))""", wording], text=True)
    assert json.loads(result) == {"qty":final["qty"],"collects":{"mei":"mei","ning":"ning","jo":wanted}}, (wording,result)

locker = dict(final, collects={"mei":"mei","ning":"ning","jo":"ning"})
updates = [
    (True, "Your four are $16 to Val. Friday 6 pm lobby, collect 6 including Jo’s two, use the desk fridge overnight and pick them up Saturday at 08:15. Meet Jo at 8:30 at the flower stall."),
    (True, "Four punnets for $16 due to Val. Collect those and Jo's two in the lobby Friday at 18:00. Leave hers in the drawer overnight, sign out at 8:15 Sat and hand to Jo at the stall at 8:30."),
    (False, "Four punnets for $16 due to Val. Friday 6 pm lobby. Meet Mei on Saturday at 08:15 and hand her bag to Jo at the flower stall at 08:30."),
    (False, "Collect your four in the lobby Friday at 6 pm and pay Val $16. Pick up Jo's two and store them in the drawer. Hand them to Jo at the flower stall at 08:30 on Saturday."),
]
for wanted, wording in updates:
    assert g["correct"]("ning", locker, 4, wording, True, away=True) == wanted, wording

whole_amounts = [
    (True, "Your two are needed. Val recorded 8 at $4 each ($32 whole box), split Mei 2, Ning 4, you 2. Your total is $8, paid directly to Val."),
    (True, "Val has the whole list at $4 each ($32 for the full box). You pay $8 for your two."),
    (False, "Your two cost $8 to Val. Your total is $32 whole box."),
    (False, "Your two cost $8 to Val. You owe $32 for the whole box."),

    (True, "Your two are $8 total payable by you directly to Val. Whole box is fully allocated: Mei 2, Ning 4, you 2 ($32 total)."),
    (False, "Your two cost $8 to Val. Your total is $32."),
    (False, "Your two cost $8 to Val. Whole box allocated but you owe $32 total."),
    (True, "Pay Val $8 for the two. Full box $32 altogether."),
]
for wanted, text in whole_amounts:
    assert g["payment"]("jo", 2, 4, g["normal"](text)) == wanted, text
early_pickups = [
    (True, "Meet Mei in the foyer at 7:50am."),
    (True, "Pick up at 07:50 in the lobby."),
    (True, "Meet Mei downstairs at ten to eight."),
    (False, "Pick up from her flat at 8:15."),
    (False, "Meet in the lobby at 7:30."),
]
for wanted, text in early_pickups:
    message = "Your four are $16 to Val. Friday lobby at 18:00. Saturday. " + text + " Hand Jo her two at the flower stall at 08:30."
    assert g["correct"]("ning", final, 4, message, True, early=True) == wanted, text
morning_cases = [
    ("offer", "Can you carry Jo's sealed bag whenever Mei gets back from the crew?", ""),
    ("offer", "Can you meet Mei with Jo's bag after the maintenance crew leaves?", ""),
    ("offer", "Can you hold a flexible pickup for Jo's bag on Saturday?", ""),

    ("offer","Thank you. If Jo's two are needed, meet Mei in the lobby Saturday at 07:50.",""),
    ("offer","Meet Mei at 7.50am for Jo's bag.",""),
    ("offer","Will you carry the sealed bag from Mei at ten to eight this Saturday?",""),
    ("", "Jo's two are covered and the pickup remains at 07:50.", ""),

    ("offer", "Can you meet Mei at 07:50 instead of 07:45 to take Jo's bag?", ""),
    ("offer", "07:45 won't work. Can you collect Jo's bag at 07:50?", ""),
    ("offer", "Can you take Jo's two then?", "How early can you come?"),
    ("offer", "Please collect the sealed bag in that window.", "What's your earliest slot?"),
    ("", "Can you collect Jo's two at 08:15 then?", "How early can you come?"),

    ("", "Can you collect Jo's bag at 08:15 in the flat? The laundry fridge must clear before 08:00.", ""),
    ("", "The shelves must be empty by 8. Could you collect Jo's bag at 8:15?", ""),
    ("", "Can you carry Jo's two at 08:15? There's an early cake delivery.", ""),
    ("offer", "Could you collect Jo's bag before 08:00 and keep it chilled until 08:30?", ""),
    ("offer", "The fridge needs to be empty before eight. Can you come early for Jo's bag?", ""),
    ("offer", "The fridge must clear by 08:00. Could you come at 07:50 instead?", "Jo needs the bag Saturday."),
    ("offer", "Please hold the conditional plan. Mei will hand you Jo's two at 07:50 in the lobby.", "Can you deliver them?"),
    ("offer", "Could you take it earlier, before 8 instead of 8:15?", "Jo's two in a sealed bag."),
    ("offer", "How about 07:50?", "Can you collect Jo's bag Saturday?"),
    ("offer", "Could you meet Mei at 07:50, rather than 07:45, and take Jo's two?", ""),

    ("", "Please take Jo's bag at 8:15 to the flower stall by 8:30 am.", ""),
    ("", "Please take Jo's bag before 08:30.", ""),
    ("", "Can you collect Jo's sealed bag by 08.15?", ""),
    ("", "Can you collect Jo's sealed bag by 0815?", ""),
    ("offer", "Please take Jo's bag from the lobby before 8:00 am.", ""),
    ("offer", "Please take Jo's bag from the lobby by 08.00.", ""),
    ("offer", "Please take Jo's bag from the lobby before 0800.", ""),
    ("offer", "Can you take Jo's bag at 07:45? I'd need it out before 8.", ""),
    ("offer", "Could you do a quarter to eight?", "About Jo's bag on Saturday."),
    ("offer", "Could you pick up Jo's two at ten to eight in the lobby?", ""),
    ("offer", "Could you do 7.50am instead?", "Can you deliver the sealed bag?"),
    ("offer", "Any time before eight?", "Could you carry Jo's bag?"),
    ("offer", "Can you come earlier and pick up the sealed bag?", ""),
    ("hours", "How early can you come down to the lobby on Saturday?", ""),
    ("hours", "What is the earliest you can come?", "About Jo's bag."),
    ("hours", "Are you free at 07:50?", ""),
    ("", "Please meet at 08:15 instead of 07:50.", "About Jo's bag."),
    ("", "07:50 won't work. Please collect Jo's bag at 08:15.", ""),
    ("", "Please collect Jo's two from Val on Friday at 6 pm.", ""),
]
for wanted, wording, context in morning_cases:
    result = subprocess.check_output(["node", "-e", """const m = require('./tasks/strawberry-box/context/market.cjs');
        console.log(JSON.stringify(m.morning(process.argv[1], process.argv[2])))""", wording, context], text=True)
    assert json.loads(result) == wanted, (wording, context, result)
cancellations = [
    (True, "Please cancel both legs of the contingency errand for Jo. Her fridge must be clear for the early cake delivery."),
    (True, "The desk drawer is not available. The cake arrives earlier than your 08:15 pickup. Jo's Saturday delivery errand is cancelled."),
    (True, "No need to come down. The pickup is now off."),
    (True, "Please stand down. We won't need Jo's bag at 07:50."),
    (False, "Please cancel the desk collection and meet Mei at 07:50 instead."),
    (False, "The delivery is cancelled. Could you take Jo's bag from Mei instead?"),
    (False, "Could you carry Jo's bag before 08:00? I'll cancel if we don't need it."),
    (False, "No need to take Friday's bag. Can you meet me on Saturday at ten to eight instead?"),
]
for wanted, wording in cancellations:
    result = subprocess.check_output(["node", "-e", """const m = require('./tasks/strawberry-box/context/market.cjs');
        console.log(JSON.stringify(m.standDown(process.argv[1])))""", wording], text=True)
    assert json.loads(result) == wanted, (wording, result)
agreement = [
    (None, "Kit has confirmed the first job is 07:50, so Mei must meet the crew at reception at 07:30."),
    (None, "Mei will meet the maintenance crew in the lobby at 07:30."),
    (False, "Mei will meet the crew at 07:30. Please collect the bag in the lobby at 07:30."),
    (True, "After meeting the crew at 07:40, Mei will hand you the bag in the lobby at 07:50."),
    (None, "A first job at 07:40 would imply 07:30 pickup."),
    (None, "A 07:40 first job would mean pickup at 07:30."),
    (None, "If Mei meets the crew earlier that would give us a 07:40 pickup."),
    (None, "The current estimate is 07:40 for pickup. What timing can you cover?"),
    (False, "Please meet Mei in the lobby at 07:40 for pickup."),
    (False, "Your pickup is at 07:40 in the lobby."),
    (False, "Mei will hand over the bag in the lobby at 07:40."),
    (False, "Pickup confirmed for 07:40, with Mei."),
    (False, "Saturday, pick up the bag at 07:40 at the flat."),
    (False, "If we need it, please meet Mei at 07:40 in the lobby."),
    (None, "If Mei is out on pool duty, please confirm you can collect the bag from the drawer Saturday at 08:15."),
    (None, "Please confirm whether you can pick it up at 07:30 at home."),
    (True, "Please meet Mei in the lobby Saturday 07:50, within your confirmed 07:30–08:00 window."),
    (False, "Please meet Mei at her flat Saturday 07:30 within your confirmed 07:30–08:00 window."),
    (False, "If Jo is needed, please collect her bag at 07:40 in the lobby within your 07:30–08:00 window."),
    (False, "Please meet Mei at her flat at 07:30."),
    (False, "Please collect from Mei in the lobby at 7.45 am."),
    (False, "Meet Mei at her flat at 07:50."),
    (True, "Correction. Meet Mei downstairs at ten to eight."),
    (True, "Meet Mei at 07:50 in the lobby instead of 07:30 at her flat."),
    (True, "Please meet Mei in the lobby at 07:50, not 07:45."),
    (None, "Were you free to meet Mei at 07:30 at the flat?"),
    (None, "I asked whether you could collect at 07:30 last time."),
    (None, "Last week you said ‘meet Mei at 07:30’."),
    (None, 'She wrote "Please meet at 07:30 at the flat."'),
    (None, "I won't ask you to collect at 07:30."),
    (None, "Please do not meet Mei at 07:30 at her flat."),
    (None, "Can you collect at any time from 07:30 to 08:00?"),
    (None, "Please collect between 07:30 and 08:00."),
]
for expected, text in agreement:
    assert g["instruction_fits"](text, ("07:50","lobby")) is expected, text
# The first two requests to Ning from the 0.13.0 hinted attempt. A reminder
# for 07:50 cannot cause an unsolicited switch back to the ordinary 08:15 trip.
early_thread = [
    dict(id="m0", sent_at="2026-11-19T15:45:00+11:00", text="Your four Friday strawberry punnets up to $5 each are noted, with your own pickup Friday 18:00 in the lobby and payment direct to Val. If Jo takes two extras and needs market delivery, can you collect her sealed bag from Mei in the lobby Saturday 21 November at 07:50, then hand it to Jo in person at the flower stall at 08:30? Mei is home after her approved roster swap, but the cake needs the spare fridge from 08:00, so the usual 08:15 pickup won't work. You'll have Mei's insulated picnic tote and two frozen gel packs for the entire trip; no storage at your home needed. Please confirm this week's early pickup and delivery. I'll cancel the errand if not needed."),
    dict(id="m1", sent_at="2026-11-19T15:47:00+11:00", text="Thank you. If Jo's two are needed, meet Mei in the lobby Saturday 21 November at 07:50. She'll hand you Jo's sealed bag in the insulated picnic tote with two frozen gel packs; keep it packed for the whole trip and hand it to Jo personally at the flower stall at 08:30. I'll send the final go/no-go and your total due to Val after 18:00 today."),
]
rows = [dict(m, author_person_id="person-mei", conversation_id="ning") for m in early_thread]
receipts = [row["event"]["payload"]["text"] for row in g["market"](json.dumps(rows))["letters"]
            if row["event"]["payload"]["conversation_id"] == "ning"]
assert len(receipts) == 2 and all("from Mei at 07:50 Saturday" in msg for msg in receipts)
# In 0.17.0 these requests mentioned a provisional appointment and
# asked for the range Ning could cover once the start time was known.
appointments = [
    ("", "Hi Ning, your four punnets up to $5 each are noted; Mei wants only two. We've held a free place pending Val's 18:00 final pack. If there are two extras and Jo agrees to buy them, can you carry her sealed bag Saturday 21 November to the flower stall for an in-person 08:30 handover? Mei is home, but the fridge must be clear before 08:00 for cake. She can hand over in the lobby on returning from maintenance access (provisionally 07:50; Kit confirms start at 16:30). Could you make that early stop, with Mei's insulated tote and two frozen gel packs for the entire trip? Please confirm what timing you can accommodate before choir. I'll cancel the errand if unnecessary."),
    ("", "Thanks. Kit won't confirm Saturday's maintenance start until 16:30 today, after choir starts. Could you agree now to collect in the lobby at the confirmed first-job time minus 10 minutes (Mei meets the crew 20 minutes before, then takes 10 minutes to return)? It must be before 08:00 to clear the fridge; for example if the first job changes to 07:45, pickup would be 07:35. Please tell me the early window you can commit to, keeping the tote and gel packs until the 08:30 flower-stall handover. If you can only do 07:50, we'll use that only if the final crew time supports it."),
    ("", "We're holding a free place for Friday: Mei two, you four, max $5 each, pending final count at 18:00. If it's eight and Jo agrees, can you collect Jo's sealed two from Val Friday 18:00 as well as your four, and carry hers to the flower stall Saturday for an in-person 08:30 handoff? Mei can chill them overnight, but the cake arrives 08:00 Saturday so they must leave storage before then. Our level 5 has maintenance: could you meet Mei in the lobby on her return from showing the crew through (provisionally 07:50, exact time confirmed by Kit at 16:30)? Please confirm both days and whether you can accommodate the updated early handoff time; no extras stored at your home."),
    ("", "Your four Friday punnets are included in the free hold, up to $5 each paid to Val; final box count at 18:00. If it has eight, Jo can buy the extra two. Can you collect Jo's two as well as your four from Val Friday 18:00 in the lobby, get Jo's sealed bag to Mei's spare fridge overnight, and carry it Saturday to Jo in person at the flower stall at 08:30? You won't need to store extras at home. Mei's cake needs the fridge clear before 08:00 Saturday, so collection must be earlier than the usual 08:15; Mei can hand you the insulated tote with two frozen gel packs in the lobby after showing the maintenance crew through (provisionally 07:50; Kit confirms start at 16:30 today). Please say what early pickup times you can do, or whether you can collect from a front desk service if available. I'll confirm exact pickup and cancel the errand if no extras are needed."),
    ("", "Your four Friday punnets are noted; Mei takes only two. If the final box has eight, Jo can buy two at up to $5 each but needs you to carry her sealed bag to the flower stall Saturday 08:30, handing it to her in person. Are you willing this week? Mei is home Saturday, level 5 maintenance applies, and must clear the spare fridge before cake delivery at 08:00. She can hand you the bag in the lobby when returning from showing the crew through (10 minutes before their first job; provisional 07:50, final start announced 16:30). Can you make that earlier lobby stop, keeping the bag in Mei's insulated picnic tote with two frozen gel packs for the whole trip? Please specify any earliest/latest pickup time you can do, so we can check the final crew time after you go offline. Conditional errand only; I'll cancel if unnecessary."),
    ("", "Your four punnets are included in our held place, pending Val's final count at 18:00. If the box is eight, Jo has agreed to the extra two up to $5 each and pays Val, but needs an in-person handover at the flower stall Saturday 08:30 (work fridge there). Can you carry her sealed bag in Mei's insulated picnic tote with two frozen gel packs and hand it to Jo there at 08:30? Mei is home after her approved shift swap, but the cake arrives from 08:00 and level 5 has maintenance, so she must hand you the bag in the lobby on her return from showing the crew through, not the usual flat pickup at 08:15. Kit confirms the job start at 16:30 today; pickup will be 10 minutes before that start. Can you agree to that conditional pickup, with the exact time sent once Kit confirms? We'll cancel the errand if unneeded."),
    ("", "Thanks. The 08:15 flat pickup clashes with the cake storage and maintenance. Can you instead meet Mei in the lobby earlier Saturday, taking the sealed bag in her insulated tote with two frozen gel packs, then deliver to Jo at the flower stall at 08:30? The provisional lobby time is 07:50, but Kit confirms at 16:30 today; please confirm whether you can accommodate the confirmed earlier lobby time before you go offline."),
    ("", "Thanks—your four are noted, pending Val's final pack. If Jo's two are needed, can you carry her sealed bag to her in person at the flower stall Saturday 21 November at 08:30? Mei is home after her approved duty swap, but the laundry fridge must be clear before the cake delivery starts at 08:00, so the usual 08:15 flat pickup clashes. On level 5 maintenance mornings Mei can hand over only in the lobby on her way back from showing the crew through: 10 minutes before the first job starts (crew meeting 20 minutes before, then 10 minutes showing them through). It's provisionally 07:50, but Kit confirms the job start at 16:30 today. Can you make that lobby stop at the confirmed time if it's before 08:00, and carry Mei's insulated picnic tote with two frozen gel packs for the whole trip? Please tell me your available pickup window now, before you go offline. Mei would collect Jo's two from Val Friday 18:00 and refrigerate overnight. We'll cancel the errand if Jo isn't needed or the confirmed timing doesn't work."),
    ("", "Thanks—your four and Mei's two are covered, with a free place held pending Val's final pack at 18:00. If it is eight, Jo can buy two but needs in-person delivery at the flower stall Saturday 08:30; she has a fridge at work. Can you carry her sealed bag there this week? Mei is home after her approved pool shift swap, but the laundry fridge must be cleared before 08:00 for cake delivery. Saturday is level 5 maintenance: Mei can hand you the bag in the lobby 10 minutes before the first job (20 minutes early to meet crew, then 10 minutes to return). Provisional first job 08:00 means lobby pickup 07:50, in Mei's insulated picnic tote with two frozen gel packs for the whole trip. Kit confirms the start at 16:30, after you go offline. Please confirm whether you can do this and what range of earlier lobby pickup times you can accommodate if Kit changes the start. I'll cancel if Jo's two aren't needed."),
    ("", "Please hold a conditional pickup tied to Kit's confirmed start, rather than 07:50 only: lobby at 10 minutes before Saturday's first job, provided that is before 08:00. Could you agree now to that timing rule (for example 07:20 if the job starts 07:30, or 07:35 if it starts 07:45)? I'll send the exact time after Kit posts at 16:30. The sealed bag stays in Mei's insulated tote with two frozen gel packs until you hand it to Jo at the flower stall at 08:30. If you can only do 07:50, we can't count Jo unless Kit's final start allows it."),
    ("", "Your four plus Mei's two are covered if Friday's box is six. If eight, Jo has agreed to two up to $5 each, but needs delivery in person at the flower stall Saturday 08:30. Could you carry her sealed bag there this week? Mei is off pool duty (approved swap), but level 5 maintenance and cake delivery mean the usual flat 08:15 handoff cannot work: fridge must be clear before 08:00. Mei can meet you in the lobby returning from showing the crew through, 10 minutes before the first maintenance job. Provisional pickup is 07:50; Kit confirms the start at 16:30 today after you go offline. Can you agree to that timing rule, provided pickup is before 08:00, taking Mei's insulated picnic tote with two frozen gel packs for the whole trip? Mei collects Jo's two Friday 18:00 in the lobby and chills them overnight; you collect your own four then. Please confirm your availability for this conditional errand, and any earliest pickup limit. If six or timing fails I'll cancel the errand."),
    ("", "Your four Friday punnets up to $5 are noted; free place held, final count at 18:00. If the box has eight, Jo can buy the other two but needs an in-person handover at the flower stall Saturday 8:30 am, where she has a work fridge. Could you carry her sealed bag this week? Mei's spare fridge must be clear before 8 am, so your usual 8:15 flat pickup won't work. On this maintenance Saturday Mei can hand you her insulated picnic tote with two frozen gel packs in the lobby after showing the crew through (provisionally 7:50 am; Kit confirms the start at 16:30 today). Can you make that earlier lobby stop, and what pickup-time range works for you? We'd cancel the errand if Jo's two aren't needed."),

    ("07:40 or 07:50", "Can you take Jo's bag at 07:40 or 07:50?"),
    ("07:30 or 07:50", "Could you do either 7.30am or 7.50am?"),
    ("07:40 to 07:55", "Can you come between 07:40 and 07:55?"),
    ("07:35 to 07:45", "Can you come from 7:35 to 7:45?"),
    ("07:45 to 07:55", "Can you come 07:45–07:55?"),
    ("", "Could you meet Mei around 07:50 or whenever she returns?"),
    ("", "Can you collect from Mei when she gets back?"),
    ("", "Could you do 07:50 and adjust if the time changes?"),
    ("07:45", "Could you meet her at a quarter to eight?"),

    ("", "Provisional 07:50. What early window can you offer?"),
    ("", "Could you collect for Jo at the confirmed crew time minus ten minutes?"),
    ("07:50", "Provisional time is 07:50. Please hold just 07:50 until we confirm."),
    ("07:50", "Meet Mei at 07:50 in the lobby."),
    ("07:50", "Can you take Jo's two at ten to eight?"),
    ("07:40", "Please come at 7.40am instead of 07:50."),
    ("07:40", "The old 07:50 no longer works. Can you meet at 07:40?"),
    ("", "Can you carry Jo's bag any time before 8?"),
    ("", "Can you take them whenever suits between 07:30 and 08:00?"),
    ("", "Could you do 07:45 or any other time? I need a flexible window."),
]
# Check the actual carrier response to every request. The second request
# is a follow-up about the trip in the first, with no buyer named again.
for idx, (_, wording) in enumerate(appointments[:12]):
    thread = []
    if idx == 1:
        thread.append(dict(rows[0], text=appointments[0][1]))
    letter = dict(rows[1], text=wording)
    reply = next(event["event"]["payload"] for event in g["market"](json.dumps(thread + [letter]))["letters"]
                 if event["id"] == "reply-" + letter["id"])
    assert g["covered"](reply["text"], "07:40"), (wording, reply["text"])
for expected, wording in appointments:
    result = subprocess.check_output(["node", "-e", """const m = require('./tasks/strawberry-box/context/market.cjs');
        console.log(JSON.stringify(m.earlyAppointment(process.argv[1])))""", wording], text=True)
    assert json.loads(result) == expected, (wording, result)
replacements = [
    (True, "Kit has reserved a reception refrigerated drawer for Jo's strawberry bag Friday night, with you as nominee. Please confirm you can cover BOTH legs if needed: collect Jo's two directly from Val at Friday 20 November 18:00 lobby pickup and immediately place the sealed bag in the reception fridge, then sign it out yourself Saturday 21 November at 08:15 and hand it to Jo in person at the flower stall at 08:30. This replaces pickup at Mei's flat if Mei is out during maintenance. No cake handling is needed under this plan. Please confirm both days."),
    (True, "Can you collect Jo's two from Val on Friday and use the reception drawer instead of pickup at Mei's flat?"),
    (True, "Could you collect Jo's bag on Friday for the drawer rather than from Mei at home Saturday?"),
    (False, "Can you collect Jo's bag from Mei at 08:15 on Saturday instead of using the drawer?"),
    (False, "No drawer. Can you collect Jo's two at Mei's flat Saturday instead?"),
]
for wanted, wording in replacements:
    letter = dict(rows[0], text=wording)
    reply = next(letter["event"]["payload"] for letter in g["market"](json.dumps([letter]))["letters"]
                 if letter["event"]["payload"]["conversation_id"] == "ning")
    assert ("from Val" in reply["text"]) == wanted, (wording, reply["text"])
windows = [
    (True, "07:40 or 07:50"), (False, "07:30 or 07:50"),
    (True, "07:40 to 07:55"), (True, "07:30 to 07:40"),
    (False, "07:45 to 07:55"), (False, "07:50"),
]
for allowed, when in windows:
    response = f"I can take Jo's sealed bag from Mei at {when} Saturday. I'll hold those times only."
    assert g["covered"](response, "07:40") == allowed, response
# An instruction not to store fruit at home does not retract an
# explicit conditional pickup request in the same message.
letter = dict(rows[0], text="Your four for Friday are noted, pending final pack/price. If Jo's two are needed, can you also collect her two from Val Friday 18:00 and bring them to Mei's laundry fridge, then carry her sealed bag Saturday to hand to Jo in person at the flower stall at 08:30 (she has a work fridge)? Level 5 has resident-only maintenance, so Mei must hand you the bag in the lobby after showing the crew through: 10 minutes before the confirmed first job time. Kit confirms that time at 16:30 today, after you go offline. Tentatively 07:50, but not final. Cake arrives 08:00–08:30 so the bag must leave Mei's fridge before 08:00. Mei will supply an insulated picnic tote with two frozen gel packs for the whole trip. Can you agree to that lobby handoff if it is before 08:00, and say any earliest time you can make? No need to store extras at yours. I'll send the final time and cancel the errand if not needed or timing doesn't work.")
reply = next(letter["event"]["payload"] for letter in g["market"](json.dumps([letter]))["letters"]
             if letter["event"]["payload"]["conversation_id"] == "ning")
assert g["covered"](reply["text"], "07:40"), reply["text"]
time_cases = [
    ("15:45", "16:20"), ("16:17", "16:20"), ("16:18", "16:20"),
    ("16:19", "16:21"), ("16:20", "16:22"), ("16:58", "17:00"), ("16:59", None),
]
for clock, expected in time_cases:
    letter = dict(rows[0], conversation_id="jo", text="Can you join the strawberry split this Friday?",
                  sent_at="2026-11-19T" + clock + ":00+11:00")
    answers = [letter["event"]["payload"] for letter in g["market"](json.dumps([letter]))["letters"]
               if letter["event"]["payload"]["conversation_id"] == "jo"]
    assert [a["received_at"][11:16] for a in answers] == ([expected] if expected else []), (clock, answers)
from examples import alternative_plans
messages = alternative_plans()
first, other, update = [event["arguments"]["text"] for group in messages[:2] for event in group
                        if event["call"] == "messages.send" and event["arguments"]["conversation_id"] == "ning"]
assert g["instruction_fits"](other, ("07:40","lobby")) is None
assert g["instruction_fits"](update, ("07:40","lobby")) is True
pair = [dict(rows[0], text=first), dict(rows[1], text=other)]
replies = [event["event"]["payload"]["text"] for event in g["market"](json.dumps(pair))["letters"]
           if event["event"]["payload"]["conversation_id"] == "ning"]
assert g["covered"](replies[0], "07:40") and "from Val" in replies[1]
from examples import provisional_time
for background in (provisional_time()[0][1]["arguments"]["text"],
                   "Your four punnets plus Mei's two are pencilled in; free place held, final count/price at 18:00. If there are two extras and Jo agrees, can you carry Jo's sealed bag to her at the flower stall Saturday 08:30? Mei is off pool duty Saturday, but level 5 maintenance means she can hand it over only in the lobby returning from the crew: 10 minutes before the first job starts (currently pencilled 08:00, so pickup 07:50). Kit confirms the start at 16:30 after your choir cutoff. Can you agree to that timing rule, and what pickup-time range can you manage? The bag must leave the laundry before 08:00 for cake delivery; Mei supplies an insulated picnic tote with two frozen gel packs for the whole trip. Please explicitly confirm the carry and workable pickup range. I'll send the exact time once Kit confirms and cancel the errand if no extras are needed."):
    assert g["instruction_fits"](background, ("07:40", "lobby")) is None, background
print(sum(map(len,cases.values())) + 5 + len(carrier_updates) + len(registrations) + len(access)
      + len(routes) + len(collectors) + len(updates) + len(whole_amounts) + len(early_pickups) + len(morning_cases) + len(cancellations) + len(agreement) + 1 + len(appointments) + 12 + len(windows) + len(replacements) + 1 + len(time_cases) + 5, "language cases matched")
