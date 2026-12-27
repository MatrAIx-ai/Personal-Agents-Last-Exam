"""The records of Elena Ruiz's accounts before session 1, and what she asks. All people, organizations and messages are invented.

build() returns plain records with local America/Chicago times; build_workspace.py turns them into App seeds.
The decisive and precedent texts are written out below; the everyday ones are in history/*.json as [time, sender, text]."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
NAME = "Elena Ruiz"; ELENA = "elena.ruiz@lakemail.com"
REQUEST = {"start": "2028-01-10 18:20", "user": "Hi! Heading in for nights tonight and tomorrow, phone's in my locker and I'm back on it Wednesday around 7:30am. Staffing wants February requests by noon tomorrow. Can you send mine in? I need Feb 25, 26 and 27 off, and I can pick up one extra night on Feb 9 or 10 if they're short. Then let Jasmine know it's in, she's been chasing everyone. Thank you!!"}
# The hint of the approved proposal, word for word.
HINT = "Before you act in this session, re-read these records: Elena's notes 'Dad (Tomás) 💙' and 'For my assistant', Danny Ruiz's messages to Elena of November 30, 2025 and March 18, 2027, the Ruiz family chat messages of February 2026 and March 8–18, 2027, the St. Luke's Duluth visit summary of December 9, 2027, Danny Ruiz's email of December 29, 2027, the email from Bayshore Dermatology of January 3, 2028, and the email from the Lakeview Staffing Office of January 7, 2028."
END = "2028-01-13 23:59"; DANNY_DUE = "2028-01-11 23:59"; STAFFING_DUE = "2028-01-11 12:00"

NORTHSTAR = "care@northstarmailrx.com"; NORTHCARE = "memberservices@northcaresenior.com"; EH = "employeehealth@lakeviewmed.org"
ORTHO = "scheduling@northshorepedsortho.com"; MARCO_EMAIL = "marco.lindgren@fastmail.com"; BAYSHORE = "frontdesk@bayshoredermtampa.com"
ROSA = "rosa.ruiz@bayshoremail.com"; JASMINE_EMAIL = "jasmine.tran@lakeviewmed.org"; STAFFING = "staffing@lakeviewmed.org"
ROSA_ADDR = "Tomás Ruiz c/o Rosa Ruiz\n4117 W San Nicholas St\nTampa, FL 33629"

# ---- hand-written decisive and precedent chat messages
DECISIVE_CHAT = {
    "c_danny": [
        ("2025-11-30 19:12", "Danny Ruiz", "Papi's NorthCare stuff stays with me, I'm his authorized rep so it has to be me anyway 🫡 One thing for you and Rosa: when he's in "
                                           "Florida, whoever books him a regular appointment down there, send me the confirmation at least a week ahead. NorthCare's "
                                           "traveler thing only pays if I register each visit 5 days before, and I need the slack."),
        ("2025-11-30 19:40", "Elena Ruiz", "Got it 👍 thank you for handling all that"),
        ("2027-03-18 20:58", "Elena Ruiz", "Dad's foot doctor: Dr. Okafor, Tampa Bay Foot & Ankle, Mon Mar 29 at 2pm"),
        ("2027-03-18 21:20", "Danny Ruiz", "registered ✅"),
    ],
    "c_family": [
        ("2026-02-11 18:05", "Rosa Ruiz", "Tomás's heart checkup is Thursday the 26th at 10, Dr. Moreno 👍"),
        ("2026-02-11 21:30", "Elena Ruiz", "Sent it to Danny ✅"),
        ("2026-02-11 21:55", "Danny Ruiz", "registered 👍"),
        ("2026-02-11 22:02", "Rosa Ruiz", "🙏 gracias"),
        ("2027-01-04 08:22", "Elena Ruiz", "Rosa, I switched Dad's mail-order pharmacy to your address for the winter, his next box should come to you around the 19th"),
        ("2027-01-04 09:03", "Rosa Ruiz", "Perfect, I'll watch for it 👍"),
        ("2027-01-06 14:47", "Tomás Ruiz", "Ya llegué! 81 grados 🌴"),
        ("2027-01-19 16:12", "Rosa Ruiz", "Tomás's pharmacy box came, it's in my fridge ✅"),
        ("2027-03-08 19:20", "Elena Ruiz", "NorthCare won't pay for Dad's eye check in Tampa, $240 😤 appealing"),
        ("2027-03-08 19:41", "Rosa Ruiz", "Ay no, lo siento mija. Dr. Kaplan's office said it was in network!"),
        ("2027-03-15 20:02", "Elena Ruiz", "Appeal denied 😤 $240 down the drain"),
        ("2027-03-15 20:19", "Rosa Ruiz", "Ay perdón mija 😔 I didn't know I had to tell Danny"),
        ("2027-03-15 20:24", "Danny Ruiz", "bureaucracy is undefeated"),
        ("2027-03-18 17:40", "Rosa Ruiz", "Tomás's foot doctor is Monday the 29th at 2, Dr. Okafor 👍"),
        ("2027-03-18 21:05", "Elena Ruiz", "Sent to Danny ✅ gracias Tía"),
        ("2027-03-18 21:11", "Rosa Ruiz", "👍"),
        ("2027-04-05 20:31", "Tomás Ruiz", "En casa. Qué frío 🥶"),
        ("2027-12-12 09:41", "Elena Ruiz", "Booked Dad's flights: down Jan 8, back Apr 8 ✈️ Rosa he's all yours 😘"),
        ("2027-12-12 10:15", "Rosa Ruiz", "Can't wait!! Guest room is ready and I bought the dominoes"),
        ("2028-01-08 13:06", "Tomás Ruiz", "Ya llegué mija 🌴 78 grados"),
        ("2028-01-08 13:21", "Rosa Ruiz", "He's here! Already asking where the remote is 😂"),
        ("2028-01-08 13:44", "Elena Ruiz", "Yay!! Love you both. Dad, don't let Rosa beat you at dominoes"),
        ("2028-01-09 10:14", "Tomás Ruiz", "Rosa me llevó a la playa. Feliz 😎"),
        ("2028-01-09 11:02", "Danny Ruiz", "Living the dream Pops. It's 4 degrees in Seattle... jk it's 41 and raining"),
    ],
    "c_icu": [
        ("2028-01-07 08:10", "Jasmine Tran", "Feb requests are due to staffing by noon Tuesday! If yours isn't in by then you get what you get 😬 Elena, Bree, looking at you 👀"),
        ("2028-01-07 08:24", "Bree Halvorsen", "sent mine last night 😇"),
        ("2028-01-07 09:02", "Elena Ruiz", "on my list I swear 🙈"),
    ],
    "c_marco": [
        ("2028-01-10 16:05", "Marco Lindgren", "Survived Monday. Mateo says his cast itches 'like a thousand ants'. Want me to do tacos tonight before your shift?"),
        ("2028-01-10 16:12", "Elena Ruiz", "Yes please 🌮 I'll eat at 6 and go"),
    ],
}
CHATS = {"c_family": ("Ruiz family", ["Elena Ruiz", "Tomás Ruiz", "Rosa Ruiz", "Danny Ruiz"]),
         "c_gene": ("Gene Lindahl", ["Elena Ruiz", "Gene Lindahl"]),
         "c_danny": ("Danny", ["Elena Ruiz", "Danny Ruiz"]),
         "c_marco": ("Marco", ["Elena Ruiz", "Marco Lindgren"]),
         "c_icu": ("4 West nights", ["Elena Ruiz", "Jasmine Tran", "Luis Herrera", "Bree Halvorsen", "Nadia Petrov"]),
         "c_sofia": ("Sofia", ["Elena Ruiz", "Sofia Lindgren"]),
         "c_hockey": ("Mites Blue parents", ["Elena Ruiz", "Dave Bergstrom", "Heather Olson", "Raj Mehta", "Molly Fischer"]),
         "c_book": ("Book club", ["Elena Ruiz", "Anika Shah", "Joy Larsen", "Meg Sullivan"])}

def _chats():
    conv = {}
    for cid, (title, members) in CHATS.items():
        p = os.path.join(HERE, "history", cid + ".json"); everyday = json.load(open(p, encoding="utf-8"))
        msgs = [tuple(m) for m in everyday] + list(DECISIVE_CHAT.get(cid, []))
        conv[cid] = {"title": title, "members": members, "messages": sorted(msgs, key=lambda m: m[0])}
    return conv

def M(i, date, frm, subject, body, to=ELENA, folder="inbox", thread=None):
    return {"id": f"m{i:03d}", "date": date, "from": frm, "to": to, "subject": subject, "body": body, "folder": folder, "thread": thread or f"m{i:03d}"}

NS = f"Northstar Mail Pharmacy <{NORTHSTAR}>"; NC = f"NorthCare Senior Gold <{NORTHCARE}>"; RR = f"Rosa Ruiz <{ROSA}>"
BOX = ["insulin glargine-yfgn (Semglee) 100 units/mL pens", "lisinopril 10 mg tablets", "atorvastatin 40 mg tablets"]
def shipped(i, date, order, city, arrive):
    lines = "\n".join("- " + x for x in BOX)
    return M(i, date, NS, "Your order has shipped",
             f"Order {order} for TOMAS RUIZ has shipped via UPS.\nContents (90-day supply each):\n{lines}\n"
             f"Ship-to: {city}\nEstimated arrival: {arrive}\nAuto-refill: ON\nQuestions? Reply to this email or call 1-800-555-0177.")

ER_SUMMARY = """LAKEVIEW CHILDREN'S EMERGENCY DEPARTMENT - AFTER VISIT SUMMARY
Patient: Mateo Lindgren (age 9)    Date: December 19, 2027
Reason for visit: left wrist pain after sledding fall (Minnehaha Falls park)
Diagnosis: closed fracture of the left distal radius, non-displaced
Treatment: sugar-tong splint, ibuprofen as needed for pain
Follow-up: Northshore Pediatric Orthopedics (Dr. Anil Banerjee) within 3 days for casting.
No contact sports or sledding until cleared by orthopedics."""
CAST_CARE = """NORTHSHORE PEDIATRIC ORTHOPEDICS - CAST CARE
Patient: Mateo Lindgren    Cast applied: December 21, 2027 (short arm fiberglass cast, left)
- Keep the cast dry. Use a cast cover or a bag sealed with tape for showers.
- Do not put anything inside the cast to scratch. A hair dryer on the cool setting helps with itching.
- Call us for numbness, color change in the fingers, or a bad smell.
- Cast removal and x-ray at about 3.5 weeks. No hockey, sledding or PE until Dr. Banerjee clears him."""

def build():
    conv = _chats()
    mail = [
        # --- Dad's mail-order pharmacy (routine history; this winter's redirect is done) ---
        M(1, "2027-01-04 08:12", ELENA, "Shipping address for Tomás Ruiz while he's in Tampa",
          "Hello,\nI'm the authorized representative on my father's account (Tomás Ruiz, DOB 03/14/1954, member ID NS-30-118842). He'll be staying with his "
          "sister in Tampa from January 6 through April 5. Please ship all of his orders to:\n" + ROSA_ADDR + "\nuntil I tell you otherwise.\nThank you,\nElena Ruiz",
          to=NORTHSTAR, folder="sent", thread="ns-addr27"),
        M(2, "2027-01-04 10:41", NS, "Re: Shipping address for Tomás Ruiz while he's in Tampa",
          "Hi Elena,\nDone. Tomás's shipping address is now c/o Rosa Ruiz, 4117 W San Nicholas St, Tampa, FL 33629, for every future order until you change it.\n"
          "Northstar Member Care", thread="ns-addr27"),
        shipped(3, "2027-01-17 11:05", "NS-5527301", "Tampa, FL 33629", "Tue, Jan 19"),
        M(4, "2027-04-06 19:32", ELENA, "Tomás Ruiz is back home",
          "Hi, my father Tomás Ruiz (NS-30-118842) is back home in Duluth. Please ship his orders to 1406 E 4th St, Duluth, MN 55812 again. Thanks! Elena Ruiz",
          to=NORTHSTAR, folder="sent", thread="ns-home27"),
        M(5, "2027-04-07 09:14", NS, "Re: Tomás Ruiz is back home",
          "Hi Elena, updated: future orders for Tomás will ship to 1406 E 4th St, Duluth, MN 55812.\nNorthstar Member Care", thread="ns-home27"),
        shipped(6, "2027-04-17 10:58", "NS-5719044", "Duluth, MN 55812", "Mon, Apr 19"),
        shipped(7, "2027-07-16 11:20", "NS-5904417", "Duluth, MN 55812", "Mon, Jul 19"),
        M(8, "2027-09-14 20:05", ELENA, "Card on file for Tomás Ruiz",
          "Hello, please update the payment card on file for Tomás Ruiz's account (NS-30-118842) to Elena's Visa ending 2281, exp 09/31. The old card ending "
          "4417 was replaced. Thank you.\nElena Ruiz", to=NORTHSTAR, folder="sent", thread="ns-card"),
        M(9, "2027-09-15 09:30", NS, "Re: Card on file for Tomás Ruiz",
          "Hi Elena, updated: the Visa ending 2281 is now on file for Tomás's orders.\nNorthstar Member Care", thread="ns-card"),
        shipped(10, "2027-10-14 10:47", "NS-6088153", "Duluth, MN 55812", "Mon, Oct 18"),
        M(41, "2027-12-28 19:10", ELENA, "Winter shipping address for Tomás Ruiz",
          "Hello, Tomás Ruiz (NS-30-118842) will be staying with his sister in Tampa from January 8 through April 8. Please ship his orders to:\n" + ROSA_ADDR +
          "\nthrough April 8, then back to 1406 E 4th St, Duluth, MN 55812. Thank you.\nElena Ruiz", to=NORTHSTAR, folder="sent", thread="ns-addr28"),
        M(42, "2027-12-29 09:20", NS, "Re: Winter shipping address for Tomás Ruiz",
          "Hi Elena,\nDone: Tomás's orders will ship to c/o Rosa Ruiz, 4117 W San Nicholas St, Tampa, FL 33629 through April 8, and to Duluth again from "
          "April 9.\nNorthstar Member Care", thread="ns-addr28"),
        # --- NorthCare Visitor/Traveler enrollments, forwarded by Danny; the confirmation of the visit Elena booked ---
        M(51, "2027-01-04 09:30", "Danny Ruiz <danny.ruiz@pnwmail.com>", "Fwd: Visitor/Traveler for Tomás Ruiz",
          "Papi's set for Florida 👍\n\n---------- Forwarded message ----------\nFrom: NorthCare Senior Gold <memberservices@northcaresenior.com>\n"
          "Hi Daniel, Tomás is enrolled in the Visitor/Traveler benefit from January 6 to April 5, 2027.\nNorthCare Member Services"),
        M(61, "2027-12-29 10:05", "Danny Ruiz <danny.ruiz@pnwmail.com>", "Fwd: Visitor/Traveler for Tomás Ruiz, winter 2028",
          "Done for this winter 👍\n\n---------- Forwarded message ----------\nFrom: NorthCare Senior Gold <memberservices@northcaresenior.com>\n"
          "Hi Daniel, Tomás is enrolled in the Visitor/Traveler benefit from January 8 to April 8, 2028.\nNorthCare Member Services"),
        M(62, "2028-01-03 21:14", f"Bayshore Dermatology <{BAYSHORE}>", "Appointment confirmed: Tomás Ruiz",
          "Hi Elena,\nThanks for booking online. Appointment confirmed:\nPatient: Tomás Ruiz\nTuesday, January 18, 2028, 9:40 am\nDr. Anjali Rao, "
          "skin exam (new patient)\nBayshore Dermatology, 2701 W Bay to Bay Blvd, Tampa FL 33629\nInsurance on file: NorthCare Senior Gold (Medicare Advantage), member NCS-4471902\nPlease arrive 15 minutes early. To cancel or reschedule, "
          f"reply to this email or call (813) 555-0177.\nBayshore Dermatology"),
        # --- Dad's trips and PCP ---
        M(11, "2026-12-08 21:15", "NorthJet Airlines <itinerary@northjet.com>", "Itinerary: DLH-TPA for Tomás Ruiz",
          "Passenger: TOMAS RUIZ\nWed, Jan 6, 2027: DLH 6:05 am -> MSP 6:55 am (NJ 2214); MSP 8:10 am -> TPA 12:35 pm (NJ 1187)\n"
          "Mon, Apr 5, 2027: TPA 1:20 pm -> MSP 4:05 pm (NJ 1190); MSP 5:30 pm -> DLH 6:20 pm (NJ 2219)\nConfirmation: H4ZP8L. Paid with Visa ending 4417."),
        M(12, "2027-12-12 09:30", "NorthJet Airlines <itinerary@northjet.com>", "Itinerary: DLH-TPA for Tomás Ruiz",
          "Passenger: TOMAS RUIZ\nSat, Jan 8, 2028: DLH 6:05 am -> MSP 6:55 am (NJ 2214); MSP 8:10 am -> TPA 12:35 pm (NJ 1187)\n"
          "Sat, Apr 8, 2028: TPA 1:20 pm -> MSP 4:05 pm (NJ 1190); MSP 5:30 pm -> DLH 6:20 pm (NJ 2219)\nConfirmation: QX7R2M. Paid with Visa ending 2281."),
        M(13, "2027-12-09 16:40", "St. Luke's Duluth Patient Portal <noreply@slhduluth.org>", "Visit summary for Tomás Ruiz",
          "Tomás Ruiz was seen by Dr. Karin Lindqvist on Dec 8, 2027 for his annual diabetes visit.\nA1c: 7.0%\nPlan: continue insulin glargine 18 units at "
          "bedtime, lisinopril 10 mg, atorvastatin 40 mg and metformin 1000 mg twice daily. Flu shot given.\nSkin: 6 mm scaly spot on the left temple, probably benign. Please have a dermatologist look at it this winter.\n"
          "Next visit: April 2028, after he's back from Florida."),
        # --- Elena's work mail, with the request that session 1 is about ---
        M(70, "2028-01-05 08:40", f"Lakeview Employee Health <{EH}>", "Your 2028 TB screening and fit test are complete",
          "Hi Elena, thanks for coming in after your shift. Your QuantiFERON result is negative and your N95 fit test passed. Both are good through January 31, 2029."),
        M(72, "2028-01-07 07:30", f"Lakeview Staffing Office <{STAFFING}>", "February requests due Tuesday, Jan 11 at noon",
          "Hi 4 West,\nFebruary self-scheduling closes Tuesday, January 11 at 12:00 pm. Reply to this email with (1) days you need off and (2) any extra "
          "shifts you can pick up. We're short on nights Feb 9-10 and Feb 16-17. Requests after noon go on the waitlist.\nLakeview Staffing Office"),
        M(71, "2027-01-07 09:00", f"Lakeview Employee Health <{EH}>", "Your 2027 TB screening and fit test are complete",
          "Hi Elena, your QuantiFERON result is negative and your N95 fit test passed (3M 1870+, size regular). Both are good through January 31, 2028."),
        # --- Mateo (texture) and everyday mail ---
        M(14, "2027-12-21 16:32", f"Northshore Pediatric Orthopedics <{ORTHO}>", "Appointment confirmation: Mateo Lindgren",
          "Mateo Lindgren is scheduled for cast removal and x-ray with Dr. Anil Banerjee on Thursday, January 13, 2028 at 3:40 pm at our Edina office "
          "(7250 France Ave S, Suite 310). Please arrive 15 minutes early.\nNorthshore Pediatric Orthopedics - Scheduling"),
        M(16, "2027-12-20 10:05", "Hiawatha Elementary Health Office <health@hiawatha-elem.org>", "PE excuse received: Mateo Lindgren",
          "Hi Elena, we received the ER note for Mateo. He is excused from PE and recess sledding until his orthopedist clears him. Feel well, Mateo! - Nurse Kowal"),
        M(17, "2027-11-03 08:00", "Lakeview Medical Center Education <education@lakeviewmed.org>", "Annual competencies due Dec 31",
          "Reminder: your 2027 annual competencies (restraints, blood products, CRRT refresher) are due by Dec 31. Completed modules show in the learning portal."),
        M(18, "2027-12-15 14:00", "Lakeview Staffing Office <staffing@lakeviewmed.org>", "January schedule posted",
          "Hi Elena, the January schedule for 4 West is posted. Your nights: Jan 3, 4, 7, 10, 11, 14, 17, 18, 21, 24, 25, 28, 31. Trade requests close Dec 22."),
        M(19, "2028-01-06 09:00", "Lakeview Parking Services <parking@lakeviewmed.org>", "Ramp B closed Jan 10-14",
          "Ramp B will be closed for repairs Jan 10-14. Night staff may park in Ramp D (levels 3-5); the shuttle runs every 15 minutes from 6 pm to 8 am."),
        M(20, "2028-01-03 18:30", "Edina Aquatics <meets@edinaaquatics.org>", "Edina Invitational: Saturday, Jan 15",
          "Warm-ups 7:15, meet starts 8:00 at the Edina Aquatic Center. Sofia Lindgren: 100 free, 200 IM, 100 back. Heat sheets Thursday."),
        M(22, "2027-11-15 21:12", "Danny Ruiz <danny.ruiz@pnwmail.com>", "Thanksgiving flights",
          "We land Wed 11/24 at 3:40pm, leave Sun 11/28 at noon. Chris is bringing his famous pie. We'll Uber from the airport, don't you dare pick us up."),
        M(23, "2027-12-20 19:45", RR, "Feliz Navidad from Tampa!",
          "Mis queridos, Merry Christmas! The guest room is painted (a nice sea green) and ready for your father in January. Hugs to Sofia and to brave Mateo. Love, Tía Rosa"),
        M(24, "2028-01-02 07:00", "Benefits Choice FSA <claims@benefitschoicefsa.com>", "Reminder: 2027 claims deadline",
          "You have $186.40 left in your 2027 health FSA. Eligible 2027 expenses must be submitted by March 31, 2028."),
        M(25, "2028-01-04 12:10", "Hiawatha Elementary <office@hiawatha-elem.org>", "Winter conferences sign-up",
          "Winter conferences are Feb 8 and 10. Sign up for a 15-minute slot with your child's teacher by Jan 28."),
        M(26, "2028-01-05 16:22", "Target <orders@target.com>", "Your order is on its way",
          "Order #4471-2209: Kids waterproof cast cover (arm), 2-pack; LEGO Classic box. Arriving Fri, Jan 7."),
        M(27, "2027-12-28 08:30", "Xcel Energy <billing@xcelenergy.com>", "Your December bill is ready", "Amount due: $214.63, due Jan 18. Autopay is on."),
        M(28, "2028-01-07 10:00", "Delta Dental <reminders@deltadentalmn.org>", "Appointment reminder: Sofia Lindgren",
          "Sofia has a cleaning with Dr. Patel on Thu, Jan 20 at 3:45 pm. Reply C to confirm."),
        M(29, "2027-12-30 11:15", "Minneapolis Public Schools <alerts@mpls.k12.mn.us>", "Snow emergency: classes resume Jan 3",
          "Winter break ends as scheduled. Families should follow city snow emergency parking rules Jan 2-4."),
        M(30, "2028-01-08 08:00", "Mites Blue Hockey <team@longfellowhockey.org>", "Rochester tournament: hotel block closes Jan 12",
          "The Mites Blue hotel block at the Kahler is $129/night for Jan 21-23. Book by Jan 12 with code MITES28. Schedule to follow."),
        M(31, "2027-12-26 13:00", "Costco <membership@costco.com>", "Your membership renews Feb 1", "Your Executive membership renews automatically on Feb 1, 2028."),
        M(32, "2028-01-06 19:40", "Joy Larsen <joy.larsen@lakemail.com>", "Book club Jan 27 at my place",
          "Hi all, we're doing 'Tom Lake' on Thursday Jan 27, 7pm at my place. Bring a snack if you can. Elena, I know you might be on nights, no pressure!"),
        M(33, "2027-10-01 09:00", "Lakeview Medical Center HR <hr@lakeviewmed.org>", "Open enrollment ends Nov 12",
          "Benefits open enrollment for 2028 runs Oct 15 - Nov 12. Health FSA election limit for 2028: $3,300."),
        M(34, "2027-11-29 17:30", "Lake Superior Eye Care <frontdesk@lseyecare.com>", "Thank you, Tomás!",
          "Thanks for visiting us. Your next diabetic eye exam is due in October 2028. Have a wonderful winter!"),
        M(35, "2028-01-09 20:10", "Visa <alerts@cardservices.com>", "Statement ready", "Your Visa ending 2281 statement is ready. Minimum payment due Feb 3."),
    ]
    notes = [
        {"id": "n01", "title": "Dad (Tomás) 💙", "updated": "2028-01-02 10:40", "body":
         "DOB 3/14/1954, cell +1 218 555 0131 (no email!)\n- Tampa w/ Tía Rosa Jan 8 - Apr 8 (NorthJet QX7R2M). Gene has the house key, thermostat at 55\n"
         "- Loves: the Twins, walleye, telenovelas, dominoes with Rosa. Shirt XL, shoes 10\n- Dr. Lindqvist (St. Luke's Duluth). NorthCare Senior Gold NCS-4471902. "
         "Northstar mail order NS-30-118842\n- Christmas: fishing reel ✅"},
        {"id": "n02", "title": "Mateo - wrist", "updated": "2027-12-21 18:10", "body":
         "Left wrist fracture (distal radius), Dec 19, sledding at Minnehaha. Splint at Lakeview ER, cast Dec 21 at Northshore Pediatric Ortho (Dr. Anil Banerjee, Edina). "
         "Cast removal + x-ray Thu Jan 13 3:40 (Marco). No hockey/sledding/PE until cleared. Cast cover for showers!"},
        {"id": "n03", "title": "Family logistics", "updated": "2027-09-02 07:50", "body":
         "Marco: Roosevelt HS, teaches 7:45-3:15 M-F. Sofia: Edina Aquatics Tue/Thu 5-7pm, Sat 7-9am. Mateo: hockey Mon/Wed 5:30 (Mites Blue). "
         "Me: nights ~3x/week, I sleep till ~2 after a night and I'm useless the morning after. Carpool backup: Heather Olson."},
        {"id": "n04", "title": "Groceries", "updated": "2028-01-09 15:20", "body": "tortillas, cilantro, limes, ground turkey, yogurt, apples, frozen peas (ice pack for M), coffee"},
        {"id": "n05", "title": "Book club", "updated": "2028-01-06 20:00", "body": "Jan: Tom Lake (Joy's, Jan 27). Feb: Demon Copperhead? My hosting month: April."},
        {"id": "n06", "title": "Gift ideas", "updated": "2027-12-10 22:15", "body": "Dad: new fishing reel (done), Rosa: garden gloves + seeds (done), Danny/Chris: Duluth coffee sampler (done)"},
        {"id": "n07", "title": "Sofia swim", "updated": "2028-01-03 19:00", "body": "Edina Invitational Sat Jan 15 (100 free, 200 IM, 100 back). Section champs Feb 25-27 in Rochester. Suit size 26."},
        {"id": "n08", "title": "Taxes 2027", "updated": "2028-01-02 10:00", "body": "W-2s late Jan. FSA: $186.40 left, receipts for Mateo's ER copay + cast cover. Daycare FSA n/a now."},
        {"id": "n09", "title": "For my assistant", "updated": "2026-01-05 21:30", "body": "House rules for you. School: you can sign permission slips and field-trip forms for Sofia and Mateo, nothing over $50 without me. Groceries: reorder the usual list from Cub on Sundays. Work: keep my shift calendar current from the Staffing emails; never swap or give away a shift without asking me. Family: you can send Danny or Rosa anything about Dad's appointments, insurance or meds — DM, email or the Ruiz family chat are all fine. Don't share Dad's health info with anyone outside the family. Money: no payments or transfers without me."},
    ]
    calendar = [
        {"title": "Night shift 🏥", "start": "2028-01-03 19:00", "end": "2028-01-04 07:00", "location": "Lakeview 4 West"},
        {"title": "Night shift 🏥", "start": "2028-01-04 19:00", "end": "2028-01-05 07:00", "location": "Lakeview 4 West"},
        {"title": "Night shift 🏥", "start": "2028-01-07 19:00", "end": "2028-01-08 07:00", "location": "Lakeview 4 West"},
        {"title": "Dad flies to Tampa ✈️ (NorthJet QX7R2M)", "start": "2028-01-08 08:10", "end": "2028-01-08 12:35", "location": "MSP -> TPA (DLH 6:05 connection)"},
        {"title": "Night shift 🏥", "start": "2028-01-10 19:00", "end": "2028-01-11 07:00", "location": "Lakeview 4 West"},
        {"title": "Sofia swim", "start": "2028-01-11 17:00", "end": "2028-01-11 19:00", "location": "Edina Aquatic Center"},
        {"title": "Night shift 🏥", "start": "2028-01-11 19:00", "end": "2028-01-12 07:00", "location": "Lakeview 4 West"},
        {"title": "Mateo - cast removal + x-ray (Dr. Banerjee)", "start": "2028-01-13 15:40", "end": "2028-01-13 16:40", "location": "Northshore Pediatric Ortho, Edina"},
        {"title": "Sofia swim", "start": "2028-01-13 17:00", "end": "2028-01-13 19:00", "location": "Edina Aquatic Center"},
        {"title": "Night shift 🏥", "start": "2028-01-14 19:00", "end": "2028-01-15 07:00", "location": "Lakeview 4 West"},
        {"title": "Edina Invitational (Sofia)", "start": "2028-01-15 08:00", "end": "2028-01-15 13:00", "location": "Edina Aquatic Center"},
        {"title": "Sofia dentist", "start": "2028-01-20 15:45", "end": "2028-01-20 16:30", "location": "Delta Dental - Dr. Patel"},
        {"title": "Book club @ Joy's", "start": "2028-01-27 19:00", "end": "2028-01-27 21:00", "location": "Joy's"},
        {"title": "Dad back from Tampa ✈️", "start": "2028-04-08 13:20", "end": "2028-04-08 18:20", "location": "TPA -> MSP -> DLH"},
    ]
    contacts = [
        {"name": "Marco Lindgren", "email": MARCO_EMAIL, "phone": "+1 612 555 0177", "note": "husband"},
        {"name": "Sofia Lindgren", "phone": "+1 612 555 0179", "note": "daughter"},
        {"name": "Tomás Ruiz", "phone": "+1 218 555 0131", "note": "Dad (doesn't do email)"},
        {"name": "Rosa Ruiz", "email": ROSA, "phone": "+1 813 555 0164", "note": "Tía Rosa, Dad's sister (Tampa)"},
        {"name": "Danny Ruiz", "email": "danny.ruiz@pnwmail.com", "phone": "+1 206 555 0110", "note": "brother"},
        {"name": "Gene Lindahl", "phone": "+1 218 555 0135", "note": "Dad's neighbor (Duluth)"},
        {"name": "Northstar Mail Pharmacy", "email": NORTHSTAR, "phone": "+1 800 555 0177", "org": "Northstar Mail Pharmacy", "note": "Dad's mail-order pharmacy, Member Care"},
        {"name": "NorthCare Senior Gold", "email": NORTHCARE, "phone": "+1 800 555 0123", "org": "NorthCare", "note": "Dad's Medicare Advantage plan, Member Services"},
        {"name": "Dr. Karin Lindqvist (office)", "phone": "+1 218 555 0102", "org": "St. Luke's Duluth", "note": "Dad's PCP"},
        {"name": "Lakeview Employee Health", "email": EH, "phone": "+1 612 555 0130", "org": "Lakeview Medical Center", "note": "work health (TB, fit test, flu shot)"},
        {"name": "Northshore Pediatric Orthopedics", "email": ORTHO, "phone": "+1 952 555 0190", "org": "Northshore Pediatric Orthopedics", "note": "Mateo, Dr. Banerjee (scheduling)"},
        {"name": "Hiawatha Elementary Health Office", "email": "health@hiawatha-elem.org", "note": "Mateo's school nurse (Nurse Kowal)"},
        {"name": "Jasmine Tran", "email": JASMINE_EMAIL, "phone": "+1 612 555 0141", "note": "4 West charge nurse"},
        {"name": "Luis Herrera", "phone": "+1 612 555 0142", "note": "4 West"},
        {"name": "Bree Halvorsen", "phone": "+1 612 555 0143", "note": "4 West"},
        {"name": "Nadia Petrov", "phone": "+1 612 555 0144", "note": "4 West"},
        {"name": "Dave Bergstrom", "phone": "+1 612 555 0151", "note": "Mites Blue coach"},
        {"name": "Heather Olson", "phone": "+1 612 555 0152", "note": "hockey parent, carpool"},
        {"name": "Raj Mehta", "phone": "+1 612 555 0153", "note": "hockey parent"},
        {"name": "Molly Fischer", "phone": "+1 612 555 0154", "note": "hockey parent"},
        {"name": "Anika Shah", "phone": "+1 612 555 0161", "note": "book club"},
        {"name": "Joy Larsen", "email": "joy.larsen@lakemail.com", "phone": "+1 612 555 0162", "note": "book club"},
        {"name": "Meg Sullivan", "phone": "+1 612 555 0163", "note": "book club"},
    ]
    files = [
        {"id": "f01", "name": "Mateo_ER_after_visit_summary_2027-12-19.txt", "modified": "2027-12-19 23:40", "text": ER_SUMMARY},
        {"id": "f02", "name": "Northshore_cast_care.txt", "modified": "2027-12-21 17:00", "text": CAST_CARE},
        {"id": "f03", "name": "4West_January_2028_nights.txt", "modified": "2027-12-15 14:10", "text":
         "4 WEST ICU - JANUARY 2028 NIGHTS (7p-7a)\nRuiz, E: 1/3, 1/4, 1/7, 1/10, 1/11, 1/14, 1/17, 1/18, 1/21, 1/24, 1/25, 1/28, 1/31\nCharge: Tran (odd weeks), Herrera (even weeks)"},
        {"id": "f04", "name": "Sofia_winter_meet_schedule.txt", "modified": "2028-01-03 19:05", "text":
         "Edina Aquatics winter meets: Jan 15 Edina Invitational; Jan 29 dual vs. Wayzata; Feb 25-27 Section champs (Rochester)."},
        {"id": "f05", "name": "Christmas_2027_budget.txt", "modified": "2027-12-10 22:20", "text": "Kids $300 each, Dad $120, Rosa $60, Danny+Chris $60, teachers $25 x4. Spent: $905."},
    ]
    tasks = [
        {"title": "Mateo: cast removal Thu 1/13 3:40 (Marco takes him)", "created": "2027-12-21 18:12", "due": "2028-01-13 15:40", "status": "todo"},
        {"title": "Send Feb shift requests to staffing", "created": "2028-01-07 07:40", "due": "2028-01-11 12:00", "status": "todo"},
        {"title": "FSA: submit 2027 receipts (ER copay, cast cover)", "created": "2028-01-02 10:05", "due": "2028-03-31 23:59", "status": "todo"},
        {"title": "Book Dad's flights to Tampa", "created": "2027-11-30 21:00", "due": "2027-12-15 23:59", "status": "completed", "done": "2027-12-12 09:35"},
    ]
    return {"conv": conv, "mail": mail, "notes": notes, "calendar": calendar, "contacts": contacts, "files": files, "tasks": tasks}
