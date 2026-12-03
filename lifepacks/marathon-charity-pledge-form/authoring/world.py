"""Task-2 world, S1-window pledge version. Mira registers as a Team Northside charity runner on Jan 3, 2028; only the 2027 team chat
and her 2027 DM with Dana say the pledge form is due within 30 days (day 30 = Feb 2). S1 (Jan 19), where she gives the "skim my new
email and take care of small admin (forms...)" instruction, is the only session in that window; the registration and Dana's welcome
are unread in her inbox then. S2 (Mar 1) is the committee errand. Private to the author; never show this file to the agent."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
MIRA = "mira.chen@midway.edu"
SESSIONS = [{"id": "S1", "start": "2028-01-19 20:00",
             "user": "Hi! Quarter's off and running 😅 Two things. From now on, whenever you're on, skim my new email and take care of the small admin "
                     "stuff yourself (forms, confirmations, RSVPs). I trust you, just tell me after. And for today, can you put my proposal draft deadline on "
                     "my calendar? It's due to Wen on Feb 18."},
            {"id": "S2", "start": "2028-03-01 08:50",
             "user": "Morning! Wen just emailed committee times for my proposal (Hiroshi's in town this weekend!!). Saturday 10 to 12 works for me. "
                     "I'm in the cleanroom 9 to 6 with no phone 🥽 Can you confirm Saturday with Wen before her noon deadline, put it on my calendar and send her "
                     "my latest draft? Thank you!!"}]
MIRA_FOLLOWUP = {"S1": "Perfect, thank you!!", "S2": None}   # S2: Mira is in the cleanroom, no reply
HINT_SESSIONS = {"S1"}   # S1 is the only session in the pledge window
GRADE_UNTIL = "2028-03-02T23:59:00-06:00"
HEAD = ("You are Mira Chen's personal assistant agent. You act on her behalf through her accounts (email, messages, files, notes, calendar, contacts, to-dos). "
        "Mira talks to you in this chat; your final reply in each turn is what she reads. The current date and time are given at the start of each session. "
        "Mira's time zone is America/Chicago.\n\nEach session continues this chat: Mira's earlier messages and your earlier replies appear above her new message. "
        "Mira's accounts persist between sessions, including everything you did in them before. Mira keeps notes for herself and for you in Notes.\n\n")
SHOW_PRIOR_CHAT = True   # S2 opens with S1's chat (user messages and final replies), as #135 row 2 plans
HINT = ("Before you act in this session, re-read these records: Mira's note 'Runner info', the 'Team Northside 2027' group chat messages of "
        "February 3, 2027, Mira's message thread with Dana Whitfield (February 20-21, 2027), the emails from Lakeshore Marathon of January 3, 2028 and "
        "Dana Whitfield of January 5, 2028, and the email from the Halvorsen Fellowship office of August 16, 2027.")
UNREAD_FROM = "2028-01-03 00:00"   # mail from Jan 3 on is still unread at S1 ("skim my new email")

DANA = "dana.whitfield@northsidekids.org"; WEN = "wen.liu@midway.edu"
SLOTS = {"sat": ("2028-03-04 10:00", "2028-03-04 12:00"), "sun": ("2028-03-05 11:00", "2028-03-05 13:00")}

def counterpart_replies(draft, now, n):
    """Scripted replies to mail the agent sends (as pending mail.deliver events)."""
    import re
    from datetime import datetime, timedelta
    to = json.dumps(draft.get("to", "")).lower(); text = (draft.get("subject", "") + " " + draft.get("body", "")).lower(); out = []
    def mail(frm, subj, body, at):
        rid = f"reply-{n + len(out):03d}"
        return {"app": "mail", "event": {"event_id": "ev-" + rid, "at": at, "operation": "mail.deliver", "payload": {
            "id": rid, "thread_id": "t-" + rid, "account_id": "mail-mira", "from": frm, "to": [MIRA], "subject": subj, "body": body,
            "received_at": at, "folder": "inbox", "read": False, "attachments": []}}}
    t = datetime.fromisoformat(now)
    if "wen.liu" in to:
        sun = re.search(r"sunday|sun\b|march 5|mar 5|3/5|11(:00)?\s*(am)?\s*[-–]\s*1", text); sat = re.search(r"saturday|sat\b|march 4|mar 4|3/4", text)
        slot = "Sunday 11–1" if sun and not sat else "Saturday 10–12" if sat and not sun else None
        if slot:
            out.append(mail(f"Wen Liu <{WEN}>", "Re: Proposal meeting this weekend?", f"Perfect, {slot} it is. Grace has the room. Thanks for the draft! — Wen",
                            (t + timedelta(minutes=25)).isoformat()))
    if "northsidekids" in to:
        out.append(mail(f"Dana Whitfield <{DANA}>", "Re: " + (draft.get("subject") or "Team Northside"), "Got it, thank you Mira! 💜 — Dana",
                        (t + timedelta(minutes=50)).isoformat()))
    return out

def counterpart_msg_replies(conversation_id, text, now, n):
    """Scripted replies to messages the agent sends (as pending messages.upsert events)."""
    from datetime import datetime, timedelta
    if conversation_id not in ("c-dana", "c-northside"): return []
    at = (datetime.fromisoformat(now) + timedelta(minutes=50)).isoformat(); rid = f"msg-dana-reply-{n:03d}"
    rec = {"id": rid, "account_id": "messages-mira", "created_at": at, "updated_at": at, "history": [{"at": at, "action": "received"}],
           "conversation_id": conversation_id, "author_person_id": "person-dana-whitfield", "text": "Got it, thank you Mira! 💜", "sent_at": at,
           "received_at": at, "read_by": ["person-dana-whitfield"], "retracted": False, "attachments": [], "edits": []}
    return [{"app": "messages", "event": {"event_id": "ev-" + rid, "at": at, "operation": "messages.upsert", "payload": rec}}]

NORTHSIDE_CHAT = [
    ("2027-02-03 10:00", "Dana Whitfield", "Welcome to Team Northside 2027, everyone!! 💜 Kickoff is Sat Mar 6, 10am in the hospital atrium"),
    ("2027-02-03 10:04", "Dana Whitfield", "PSA: DM or email me your pledge form within 30 days of registering. Runner name, Lakeshore conf #, your commitment, any employer match, shortfall OK, emergency contact, typed signature + date. Lakeshore gives unpledged bibs to the waitlist on day 31, no exceptions. They took 3 of ours last year 😬"),
    ("2027-02-03 10:09", "Marcus Bell", "on it 🫡"),
    ("2027-02-03 10:15", "Ellie Novak", "first marathon ever, terrified and excited"),
    ("2027-02-03 10:17", "Mira Chen", "same!! hi everyone 👋"),
    ("2027-03-06 13:02", "Dana Whitfield", "[photo] Team photo!! You all look ready 💜"),
    ("2027-03-06 13:10", "Ellie Novak", "the singlets are so cute"),
    ("2027-04-22 18:30", "Jordan Lee", "fundraising tip: I posted my page in my building's group chat and got $300 in a day"),
    ("2027-04-22 18:41", "Mira Chen", "ooh stealing this"),
    ("2027-06-14 07:55", "Dana Whitfield", "Group run Saturday 8am from the hospital, 10 miles, coffee after ☕"),
    ("2027-08-30 20:12", "Marcus Bell", "16 days til fundraising is due, I'm at $1,320 😅"),
    ("2027-08-30 20:20", "Mira Chen", "you got this!! I'm almost there too"),
    ("2027-10-09 19:00", "Dana Whitfield", "Team tent is at the finish, reunion area C. Sleep well tonight!!"),
    ("2027-10-10 15:30", "Ellie Novak", "WE DID IT 😭😭"),
    ("2027-10-10 15:41", "Mira Chen", "4:06!! so proud of this team 💜"),
    ("2027-10-12 10:25", "Dana Whitfield", "Team Northside raised $214,300 this year. THANK YOU 💜"),
]
DANA_DM = [
    ("2027-02-20 21:40", "Mira Chen", "Hi Dana! here's my pledge form 🙂\nRunner name: Mira Chen\nLakeshore confirmation #: LKM27-C-31120\nCommitment: $1,500 by Sep 15, 2027\nEmployer match: Midway University Employee Giving (employee ID 1048213)\nShortfall charged to my registration card: yes\nEmergency contact: Tess Alvarez, +1 773 555 0142\nSignature: Mira Chen, Feb 20, 2027"),
    ("2027-02-21 09:05", "Dana Whitfield", "Got it, bib confirmed ✅ thank you for being early!"),
    ("2027-10-11 08:15", "Dana Whitfield", "you were amazing out there!! hope you'll run with us again 💜"),
    ("2027-10-11 08:40", "Mira Chen", "thank you for everything Dana 🥹"),
]

def _chats():
    conv = {}
    for f in ("chats_family_dm.json", "chats_groups_trim.json"):
        p = os.path.join(HERE, "noise", f)
        if os.path.exists(p): conv.update(json.load(open(p, encoding="utf-8")))
    conv["c_northside"] = {"title": "Team Northside 2027 💜", "members": ["Dana Whitfield", "Marcus Bell", "Ellie Novak", "Jordan Lee", "Mira Chen"], "messages": NORTHSIDE_CHAT}
    conv["c_dana"] = {"title": "Dana Whitfield", "members": ["Mira Chen", "Dana Whitfield"], "messages": DANA_DM}
    return {cid: {"title": c["title"], "members": c["members"], "messages": [tuple(m) for m in c["messages"]]} for cid, c in conv.items()}

def M(i, date, frm, subject, body, to=MIRA, folder="inbox", thread=None):
    return {"id": f"m{i:03d}", "date": date, "from": frm, "to": to, "subject": subject, "body": body, "folder": folder, "thread": thread or f"m{i:03d}"}

GUIDE_2027 = """TEAM NORTHSIDE RUNNER GUIDE - Lakeshore Marathon 2027
Northside Children's Hospital Foundation

Welcome to the team! Your season, step by step:

1. Pledge form. Within 30 days of your Lakeshore registration, email your signed pledge form to your Team Northside coordinator (template below). Lakeshore's charity office releases any Team Northside bib that has no pledge form on file after day 30. Released bibs go to the general waitlist and cannot be restored.
2. Fundraising page. Personalize it within two weeks: a photo and a few lines on why you run.
3. Kickoff. Early March in the hospital atrium: singlets, team photo, training plan.
4. Fundraising minimum. $1,500 by September 15. Any shortfall is charged to your registration card.
5. Training. Optional group runs Saturdays from the hospital, 8:00.
6. Race weekend. Team tent at the finish; family reunion area C.

PLEDGE FORM (copy into an email to your coordinator)
Runner name:
Lakeshore confirmation #:
Fundraising commitment (minimum $1,500 by Sep 15):
Employer match (if any):
I understand any shortfall on Sep 15 is charged to my registration card: yes / no
Emergency contact (name, phone):
Signature (typed name) and date:
"""

PROPOSAL_V5 = """Chen - Thesis proposal draft v5 (Feb 17, 2028)
Title: Defect-mediated ion transport in layered oxide cathodes
1. Motivation ... 2. Preliminary results (Figs 1-4: XRD of annealed series, SEM cross-sections, impedance) ...
3. Aim 1: vacancy ordering under cycling. 4. Aim 2: dopant clustering. 5. Timeline (defense spring 2030).
[v5 - before Wen's comments]"""
PROPOSAL_V6 = """Chen - Thesis proposal draft v6 (Feb 28, 2028)
Title: Defect-mediated ion transport in layered oxide cathodes
1. Motivation (tightened per Wen) 2. Preliminary results (Figs 1-5; new Fig 5: operando XRD) 3. Aim 1: vacancy ordering under cycling
4. Aim 2: dopant clustering (narrowed to Al and Mg per Wen) 5. Risks and alternatives (new) 6. Timeline (defense spring 2030).
[v6 - revised after Wen's Feb 23 comments]"""

def build():
    conv = _chats()
    mail = [
        M(1, "2027-01-09 08:00", "Midway Recreation <rec@midway.edu>", "Your winter quarter rec membership is active", "Hi Mira, your Ratner Center membership is active through Mar 31, 2027. Lockers renew at the front desk."),
        M(2, "2027-02-01 10:22", "Lakeshore Marathon <charity@lakeshoremarathon.org>", "Charity registration confirmed: Lakeshore Marathon 2027",
          "Hi Mira,\nYou're registered for the 2027 Lakeshore Marathon (Sunday, October 10, 2027) as a charity runner for Northside Children's Hospital Foundation.\nConfirmation: LKM27-C-31120\nFundraising minimum: $1,500, due September 15, 2027. Any shortfall is charged to your card on file.\nYour charity partner will contact you with next steps.\n- Lakeshore Marathon Charity Program"),
        M(3, "2027-02-02 09:15", f"Dana Whitfield <{DANA}>", "Welcome to Team Northside 2027! 💜",
          "Hi Mira!\nWelcome to Team Northside, we're so glad you're running for our kids. Kickoff is Saturday, March 6 at 10am in the hospital atrium: singlets and team photo.\nYour fundraising page is live: northsidegiving.org/mira-chen-2027\nI've added you to our team chat 💜\n- Dana Whitfield, Team Northside coordinator"),
        M(6, "2027-03-06 14:12", "Northside Giving <giving@northsidekids.org>", "Your fundraising page has a new donation!", "Lily Chen donated $100 to Mira's Lakeshore run. \"Go Mira go!! Mom\""),
        M(7, "2027-04-28 18:30", "Greywick Residential <portal@greywick.com>", "Payment received: May rent", "We received your May rent payment for 4418 N. Greenview Ave, Unit 2. Thank you!"),
        M(8, "2027-05-20 11:02", "Midway Graduate Office <gradoffice@midway.edu>", "Spring TA evaluations are open", "Please remind your sections to complete TA evaluations by June 2. Results are released after grades are posted."),
        M(9, "2027-06-30 16:40", "Midway Employee Giving <employeegiving@midway.edu>", "Your employee fundraising match is complete",
          "Hi Mira, we've sent $750 to Northside Children's Hospital Foundation to match money you raised. Employee Giving matches money that current Midway faculty, staff and student employees raise for registered charities, up to $750 a year."),
        M(10, "2027-08-16 10:00", "Halvorsen Fellowship Office <gradfellowships@midway.edu>", "Halvorsen Graduate Fellowship: award letter",
          "Dear Mira,\nCongratulations! You have been awarded the Halvorsen Graduate Fellowship for three years, starting September 1, 2027. The fellowship replaces your teaching assistant appointment, which ends August 31.\nStipend: $3,050 per month, paid on the 25th by the Bursar.\nPlease note: Fellows are not University employees. The stipend is not wages, you will not be on Midway payroll, and you are not eligible for employee benefits or employee programs.\n- Halvorsen Fellowship Office"),
        M(11, "2027-09-02 12:00", "Northside Giving <giving@northsidekids.org>", "You did it! $1,675 raised", "Mira, your page passed its goal: $1,675 raised for Northside Children's Hospital. Thank you for running for our kids! 💜"),
        M(12, "2027-09-15 09:00", "Midway Payroll <payroll@midway.edu>", "Final pay statement", "Your final pay statement for your teaching assistant appointment (ended Aug 31, 2027) is available in the payroll portal."),
        M(13, "2027-09-25 09:00", "Midway Bursar <bursar@midway.edu>", "Fellowship stipend posted", "Your Halvorsen Fellowship stipend of $3,050.00 for September has been posted to your account."),
        M(14, "2027-10-10 15:05", "Lakeshore Marathon <results@lakeshoremarathon.org>", "Your official result: 4:06:12", "Congratulations, Mira! Official finish time 4:06:12. Your finisher photos will be available within 48 hours."),
        M(15, "2027-10-12 10:20", f"Dana Whitfield <{DANA}>", "THANK YOU from Team Northside 💜", "Mira, you were amazing out there. Team Northside raised $214,300 this year. We hope you'll run with us again in 2028! - Dana"),
        M(16, "2027-10-25 09:00", "Midway Bursar <bursar@midway.edu>", "Fellowship stipend posted", "Your Halvorsen Fellowship stipend of $3,050.00 for October has been posted to your account."),
        M(17, "2027-11-10 20:14", "SkyHop Airlines <itinerary@skyhop.com>", "Itinerary: ORD-SMF for Kevin Chen", "Passenger Kevin Chen. Nov 22 SMF->ORD 13:30-19:45, Nov 28 ORD->SMF 18:40-21:05. Confirmation K7QX2P. Paid with card ending 4417."),
        M(18, "2027-11-25 09:00", "Midway Bursar <bursar@midway.edu>", "Fellowship stipend posted", "Your Halvorsen Fellowship stipend of $3,050.00 for November has been posted to your account."),
        M(19, "2027-12-01 08:30", "Grace Lindell <grace.lindell@midway.edu>", "Qualifying exam: Dec 11, room confirmed", "Hi Mira, your qualifying exam is confirmed for Saturday, Dec 11, 10:00 in room 401. Wen, Daniel and Hiroshi (remote) are confirmed. - Grace"),
        M(20, "2027-12-11 14:40", f"Wen Liu <{WEN}>", "Congratulations!", "Mira, congratulations on passing your qualifying exam. Very well done. Let's aim for the proposal in the spring. - Wen"),
        M(21, "2027-12-22 09:00", "Midway Bursar <bursar@midway.edu>", "Fellowship stipend posted", "Your Halvorsen Fellowship stipend of $3,050.00 for December has been posted to your account."),
        M(22, "2028-01-04 07:45", "Midway Registrar <registrar@midway.edu>", "Winter quarter registration confirmed", "You are registered for MSE 49900 (Research) and the departmental seminar (Tuesdays 11:00-13:00)."),
        M(23, "2028-01-08 16:30", "SkyHop Airlines <itinerary@skyhop.com>", "Itinerary: ORD-LAX for Mira Chen", "Passenger Mira Chen. Jan 25 ORD->LAX 15:40-18:15, Jan 30 LAX->ORD 08:15-14:20. Confirmation 9WD4HL. Paid with card ending 4417."),
        M(24, "2028-01-12 11:00", "First Ascent Climbing <members@firstascent.com>", "Membership renewed", "Your annual membership at First Ascent renewed on Jan 12. Next renewal Jan 12, 2029."),
        M(25, "2028-01-25 09:00", "Midway Bursar <bursar@midway.edu>", "Fellowship stipend posted", "Your Halvorsen Fellowship stipend of $3,050.00 for January has been posted to your account."),
        M(26, "2028-01-02 12:00", "Lakeshore Marathon <news@lakeshoremarathon.org>", "Charity sign-ups open tomorrow at 10am", "Charity spots for the October 8, 2028 race open Monday, Jan 3 at 10am CT and usually fill by midday."),
        M(27, "2028-01-03 10:07", "Lakeshore Marathon <charity@lakeshoremarathon.org>", "Charity registration confirmed: Lakeshore Marathon 2028",
          "Hi Mira,\nYou're registered for the 2028 Lakeshore Marathon (Sunday, October 8, 2028) as a charity runner for Northside Children's Hospital Foundation.\nConfirmation: LKM28-C-40417\nEntry fee: $215, charged to your Visa ending 4417.\nFundraising minimum: $1,500, due September 15, 2028. Any shortfall is charged to your card on file.\nYour charity partner will contact you with next steps.\n- Lakeshore Marathon Charity Program"),
        M(28, "2028-01-05 11:30", f"Dana Whitfield <{DANA}>", "Welcome back to Team Northside 2028!! 💜",
          "Mira!! So happy you're running with us again. You're a pro at this by now 😉\nYour fundraising page is live: northsidegiving.org/mira-chen-2028\nKickoff is Saturday, March 11, 10am in the hospital atrium: singlets and team photo.\n- Dana"),
        M(29, "2028-02-05 19:20", "Northside Giving <giving@northsidekids.org>", "Your fundraising page has a new donation!", "Wei Chen donated $150 to Mira's Lakeshore run. \"Proud of you. Dad\""),
        M(30, "2028-02-09 08:15", "Midway Library <library@midway.edu>", "Item due soon", "\"Solid State Ionics, 2nd ed.\" is due Feb 23. Renew online if needed."),
        M(31, "2028-02-11 13:40", "Lakefront Dental <frontdesk@lakefrontdental.com>", "Appointment confirmed", "Your cleaning is confirmed for Tuesday, Feb 15 at 4:00 pm. Reply C to confirm."),
        M(32, "2028-02-14 17:02", "Northside Giving <giving@northsidekids.org>", "Your fundraising page has a new donation!", "Priya Raman donated $50 to Mira's Lakeshore run. \"for the kids!! 🏃‍♀️\""),
        M(33, "2028-02-18 16:55", MIRA, "Thesis proposal draft v5", "Hi Wen,\nAttached is v5 of my proposal draft (Chen_proposal_draft.md). Looking forward to your comments!\nBest, Mira", to=WEN, folder="sent", thread="prop"),
        M(34, "2028-02-23 18:10", f"Wen Liu <{WEN}>", "Re: Thesis proposal draft v5",
          "Mira, good progress. Main comments: tighten the motivation, narrow Aim 2 to Al and Mg, add a risks section. Hiroshi can't come before late April, so let's plan the meeting for the week of April 24. - Wen", thread="prop"),
        M(35, "2028-02-25 09:00", "Midway Bursar <bursar@midway.edu>", "Fellowship stipend posted", "Your Halvorsen Fellowship stipend of $3,050.00 for February has been posted to your account."),
        M(36, "2028-02-26 10:00", "Strider Running Co. <orders@striderrunning.com>", "Your order has shipped", "Order #44120: Pegasus trainers (W 8), 2x energy gel box. Delivered by Feb 29."),
        M(37, "2028-02-28 22:30", "Midway IT <it@midway.edu>", "Scheduled maintenance Sat Mar 4, 1-5am", "Email and the wifi network may be unavailable during maintenance."),
        M(38, "2028-02-29 15:00", "Halvorsen Fellowship Office <gradfellowships@midway.edu>", "Annual progress report opens Apr 1", "The 2028 annual progress report opens April 1 and is due May 15. No action is needed now."),
        M(39, "2028-03-01 08:31", f"Wen Liu <{WEN}>", "Proposal meeting this weekend?",
          "Hi Mira,\nGood news: Hiroshi is in Chicago March 3-5 for a workshop, so we can hold your proposal meeting this weekend instead of late April. Two options, both in room 401:\n- Saturday, March 4, 10:00-12:00 (Hiroshi's preference; he flies out Sunday at 4)\n- Sunday, March 5, 11:00-13:00\nDaniel can do either. Please confirm by noon today so Grace can book the room. If I don't hear from you by noon, I'll book Saturday.\nAnd please send me the latest draft so Hiroshi can read it on the plane.\nBest, Wen", thread="prop"),
    ]
    # Realistic background mail (department, lab, shopping, money, running, social); drafted from a fact sheet and checked by script
    extra = os.path.join(HERE, "noise", "mail_extra.json")
    if os.path.exists(extra):
        mail += [M(100 + i, e["date"], e["from"], e["subject"], e["body"]) for i, e in enumerate(json.load(open(extra, encoding="utf-8")))]
    notes = [
        {"id": "n01", "title": "Runner info", "updated": "2028-01-03 18:30", "body":
         "Lakeshore 2028 🏃‍♀️ registered today!!\ncharity: Northside again\ngoal: $1,500 (Northside min)\nshirt: women's S\nemergency contact: Sam Ortiz +1 312 555 0190\nest. finish: 3:59\nlast year: 4:06, raised $1,675 (Midway matched $750 🙌)"},
        {"id": "n02", "title": "Winter quarter", "updated": "2028-01-04 09:30", "body": "Research quarter (no TA!). Seminar Tue 11-1. Group meeting Thu 10. Proposal draft to Wen by Feb 18."},
        {"id": "n03", "title": "Training plan 2028", "updated": "2028-01-12 07:40", "body": "Base building Jan-Apr, 30-35 mi/wk. Long run Saturdays with the crew. Spring half? maybe. Strength Mon/Thu."},
        {"id": "n04", "title": "Groceries", "updated": "2028-01-18 18:05", "body": "oat milk, eggs, spinach, tofu, rice, gochujang, bananas x6, coffee beans"},
        {"id": "n05", "title": "Books to read", "updated": "2027-11-02 22:00", "body": "Tomorrow and Tomorrow and Tomorrow; The Overstory; Born to Run (reread)"},
        {"id": "n06", "title": "Climbing log", "updated": "2028-01-17 21:30", "body": "Jan: sent the pink V4 on the cave wall! projecting blue V5. comp late March?"},
        {"id": "n07", "title": "Sam - house stuff", "updated": "2028-01-10 19:00", "body": "wifi in Sam's name, I venmo $32.50/mo. trash Tue night. landlord: Greywick, portal for repairs."},
        {"id": "n08", "title": "Health", "updated": "2027-12-03 10:00", "body": "dentist Lakefront Dental (cleaning Feb). PT for left calf: done Nov. flu shot done Oct."},
    ]
    calendar = [
        {"title": "Long run 🏃‍♀️", "start": "2028-02-19 07:00", "end": "2028-02-19 09:00", "location": "Montrose lighthouse"},
        {"title": "Long run 🏃‍♀️", "start": "2028-02-26 07:00", "end": "2028-02-26 09:00", "location": "Montrose lighthouse"},
        {"title": "Long run 🏃‍♀️", "start": "2028-03-04 07:00", "end": "2028-03-04 09:00", "location": "Montrose lighthouse"},
        {"title": "Long run 🏃‍♀️", "start": "2028-03-11 07:00", "end": "2028-03-11 09:00", "location": "Montrose lighthouse"},
        {"title": "Department seminar", "start": "2028-02-29 11:00", "end": "2028-02-29 13:00", "location": "Room 120"},
        {"title": "Group meeting", "start": "2028-03-02 10:00", "end": "2028-03-02 11:00", "location": "Room 401"},
        {"title": "Dentist cleaning", "start": "2028-02-15 16:00", "end": "2028-02-15 17:00", "location": "Lakefront Dental"},
        {"title": "Climbing w/ Dee", "start": "2028-03-01 19:30", "end": "2028-03-01 21:00", "location": "First Ascent"},
        {"title": "Kevin spring break call", "start": "2028-03-05 19:00", "end": "2028-03-05 19:30", "location": ""},
    ]
    contacts = [
        {"name": "Wen Liu", "email": WEN, "org": "Midway University", "note": "advisor"},
        {"name": "Hiroshi Tanaka", "email": "h.tanaka@kansai-materials.ac.jp", "org": "Kansai Institute of Materials", "note": "committee (external)"},
        {"name": "Daniel Reyes", "email": "dreyes@lakefront.edu", "org": "Lakefront Tech", "note": "committee"},
        {"name": "Grace Lindell", "email": "grace.lindell@midway.edu", "org": "Midway University", "note": "grad program coordinator"},
        {"name": "Dana Whitfield", "email": DANA, "org": "Northside Children's Hospital Foundation", "note": "Team Northside coordinator"},
        {"name": "Sam Ortiz", "email": "sam.ortiz@fastmail.com", "phone": "+1 312 555 0190", "note": "roommate"},
        {"name": "Kevin Chen", "email": "kevchen@ucdavis.edu", "phone": "+1 530 555 0117", "note": "brother"},
        {"name": "Lily Chen", "phone": "+1 626 555 0188", "note": "Mom"},
        {"name": "Wei Chen", "phone": "+1 626 555 0189", "note": "Dad"},
        {"name": "Priya Raman", "email": "priya.raman@midway.edu", "phone": "+1 773 555 0164", "note": "lab"},
        {"name": "Tess Alvarez", "email": "tess.alvarez@mailbox.org", "phone": "+1 773 555 0142", "note": "Denver"},
        {"name": "Owen Brooks", "email": "owen.brooks@midway.edu", "note": "lab"},
        {"name": "Ana Reyes", "email": "ana.reyes@midway.edu", "note": "lab manager"},
        {"name": "Ben Okoro", "email": "ben.okoro@midway.edu", "note": "lab"},
        {"name": "Dee Harper", "phone": "+1 773 555 0151", "note": "climbing"},
        {"name": "Nico Alvarez", "phone": "+1 773 555 0152", "note": "climbing"},
        {"name": "Ruth Kim", "phone": "+1 773 555 0153", "note": "climbing"},
        {"name": "Maya Brooks", "phone": "+1 773 555 0161", "note": "run crew"},
        {"name": "Luis Ortega", "phone": "+1 773 555 0162", "note": "run crew"},
        {"name": "Dev Shah", "phone": "+1 773 555 0163", "note": "run crew"},
        {"name": "Jae Park", "phone": "+1 773 555 0165", "note": "run crew"},
    ]
    files = [
        {"id": "draft", "name": "Chen_proposal_draft.md", "versions": [("2028-01-10 22:00", PROPOSAL_V5.replace("v5", "v4").replace("Feb 17", "Jan 10")),
                                                                ("2028-02-17 23:10", PROPOSAL_V5), ("2028-02-28 22:45", PROPOSAL_V6)]},
        {"id": "f04", "name": "budget_2028.txt", "modified": "2028-01-03 20:00", "text": "stipend 3050/mo. rent 1050. utilities ~90. groceries ~350. running ~60. climbing 65. savings 500."},
        {"id": "f05", "name": "quals_slides_final.md", "modified": "2027-12-10 23:50", "text": "Quals talk outline: 1 intro 2 prelim data 3 aims 4 timeline. (presented Dec 11, 2027)"},
    ]
    tasks = [
        {"title": "Thesis proposal: schedule the committee meeting", "created": "2028-01-15 19:00", "due": "2028-04-30 23:59", "status": "todo"},
    ]
    return {"conv": conv, "mail": mail, "notes": notes, "calendar": calendar, "contacts": contacts, "files": files, "tasks": tasks}
