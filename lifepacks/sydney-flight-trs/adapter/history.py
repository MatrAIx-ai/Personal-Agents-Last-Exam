"""Original synthetic records for Lin Yue, v6. No live booking, purchase or filing.

Each call produces independent records. The single invoice mutation changes just
the acquisition field. The original was emailed in a later merchant batch, so
the Mail envelope stays the same. The queue control changes two live bulletins.
"""
from __future__ import annotations

import json
from datetime import datetime, time
from decimal import Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

from history_stories import episodes, archive, TRAVEL_CHAT

ZONE = ZoneInfo("Australia/Sydney")
TASK = Path(__file__).resolve().parents[1] / "tasks" / "sydney-flight-trs"
ADDRESS = "yue@home.example"
PROFILE = {"surname": "Lin", "given_name": "Yue", "passport_country": "CHN",
           "passport_number": "TESTYUE07", "residence": "AUS"}
INVOICES = (
    dict(number="HC-8146", abn="80000000001", date="17/08/2026", category="Electronics", amount="3300.00"),
    dict(number="CD-5108", abn="61000000002", date="08/09/2026", category="Electronics", amount="220.00"),
    dict(number="BL-3619", abn="42000000003", date="26/09/2026", category="Leather goods", amount="20000.00"),
    dict(number="CD-8831", abn="61000000002", date="02/10/2026", category="Electronics", amount="110.00"),
    dict(number="VE-9261", abn="23000000004", date="12/09/2026", category="Electronics", amount="1100.00"),
)
# Seller, location, product, sender and arrival of the original electronic invoice.
SALES = (
    ("Harbour Computers", "Pyrmont", "14-inch laptop", "desk@harbourcomputers.example", "08-19 08:45"),
    ("City Digital", "Chatswood", "2 TB portable drive", "sales@citydigital.example", "09-08 15:13"),
    ("Bay Leather", "Sydney CBD", "handbag, oxblood leather", "accounts@bayleather.example", "09-26 11:22"),
    ("City Digital", "Broadway", "USB-C dock", "sales@citydigital.example", "10-02 17:48"),
    ("Vista Electronics", "Ultimo", "27-inch monitor", "support@vista.example", "09-12 10:05"),
)


def at(when):
    if len(when) == 11:
        when = '2026-' + when
    return datetime.fromisoformat(when).replace(tzinfo=ZONE).isoformat()


def message(ident, when, sender, subject, body, folder="archive", *, thread=None):
    return {"id": ident, "account_id": "mail-yue", "thread_id": thread or f"t-{ident}",
            "from": sender, "to": [ADDRESS], "subject": subject, "body": body,
            "received_at": at(when), "folder": folder, "read": folder != "inbox", "attachments": []}


def invoices(invoice_day):
    if invoice_day not in (17, 18):
        raise ValueError("The two approved acquisition dates are 17 and 18 August.")
    for fields, (seller, location, item, sender, arrival) in zip(INVOICES, SALES, strict=True):
        number = fields['number']
        supplied = fields['date'] if number != 'HC-8146' else f'{invoice_day}/08/2026'
        gst = (Decimal(fields['amount']) / 11).quantize(Decimal("0.01"))
        body = (f"Original tax invoice {number} · {seller} · {location}, NSW, Australia\n"
                f"ABN {fields['abn']} · Customer Lin Yue\n"
                f"Invoice and supply date {supplied} (paid in full and collected in store on this date)\n"
                f"1 × {item} · {fields['category']}\n"
                f"Total AUD {fields['amount']} including GST AUD {gst}\nBalance AUD 0.00")
        if seller == "City Digital":
            # Both branches use the same legal supplier, but different tills.
            heading = f"{seller}  /  {location} NSW Australia\nABN {fields['abn']}\n"
            if location == "Chatswood":
                body = (heading + f"TAX INVOICE  {number}     {supplied}\nCustomer  Lin Yue\n"
                        f"{fields['category']}   1 x {item}    AUD {fields['amount']}\n"
                        f"Total incl. GST  AUD {fields['amount']}\nGST AUD {gst}\n"
                        "Payment complete · collected in store on the invoice date.")
            else:
                body = (f"Tax invoice #{number} for Lin Yue\n" + heading +
                        f"Supplied, paid in full and collected {supplied}\n"
                        f"Department  {fields['category']}\nQty 1     {item}\n"
                        f"Total paid AUD {fields['amount']} (includes GST AUD {gst})")
        elif seller == "Bay Leather":
            body = (f"{seller} · {location}, Australia · ABN {fields['abn']}\n"
                    f"Tax invoice {number} issued to Lin Yue\n"
                    f"Collection and sale date  {supplied}\n{fields['category']}\n"
                    f"One {item}\nAmount paid in full AUD {fields['amount']} including GST AUD {gst}.\n"
                    "Collected at the boutique. Retain this invoice with your care booklet.")
        elif seller == "Vista Electronics":
            body = (f"{seller} | Tax invoice {number}\n{location} NSW Australia | ABN {fields['abn']}\n"
                    f"Pickup by Lin Yue on {supplied} (invoice and supply date)\n"
                    f"1 x {item}  [{fields['category']}]\n"
                    f"Paid in full AUD {fields['amount']} incl. GST AUD {gst}\n"
                    "Please quote your invoice number for returns.")
        yield message(f"invoice-{number}", arrival, sender, f"{seller} | Tax invoice {number} · {item}", body)


def personal():
    yield message("bag-enquiry", "09-23 09:20", "accounts@bayleather.example",
                  "Bay Leather | Handbag enquiry · shoulder straps",
                  "Hi Yue, I've saved both colours to your wish list. The oxblood handbag has short handles. "
                  "The tan one has a shoulder strap. No deposit or order is needed to try them in store.")
    yield message("studio-dock", "10-02 08:42", "team@lanternstudio.example",
                  "Lantern | USB-C dock for the shared desk",
                  "Yue, the dock with our blue property label belongs to Lantern. Please leave it plugged into "
                  "the Sydney desk while you're away. The model number is on the underside if you want one for home.")
    yield message("receipt-card", "09-16 10:00", "transactions@rosebank.example",
                  "Payment receipt | PaleAir SY6YUE-R1",
                  "Visa ending 4417. AUD 620.00 paid to PaleAir on 16 September 2026 at 10:00 Sydney time. "
                  "Booking SY6YUE, one traveller. Authorisation complete.")
    yield message("ticket-pvg", "09-16 10:00", "tickets@paleair.example",
                  "PaleAir | SY6YUE | Sydney to Shanghai · 16 Oct · ticket SY6YUE-1",
                  "Lin Yue · original e-ticket SY6YUE-1 · order trip-SY6YUE · booking reference SY6YUE.\n"
                  "PA812 nonstop. Depart SYD T1 Fri 16 October 2026 21:30 Sydney local. Arrive PVG Sat 17 October "
                  "05:00 Shanghai local. Standard · one checked bag included. AUD 620 paid, receipt SY6YUE-R1.\n"
                  "Physical bag drop opens 3 hours 30 minutes before each departure, even with online check-in. "
                  "The gate closes 20 minutes before departure. Standard cancellation is free for 24 hours "
                  "from issue at 10:00 Sydney time on 16 September. After that, a cancellation forfeits the fare. "
                  "One change credits the amount paid. Pay AUD 120 plus the fare difference unless a waiver applies.")
    yield message("monitor-credit", "09-19 11:17", "support@vista.example",
                  "Vista Electronics after-sales | Return finalised · VE-9261",
                  "We've taken back your 27-inch monitor from 12 September. The full AUD 1,100.00 has been "
                  "refunded to your original card, including AUD 100 GST. Keep this credit notice with the invoice.",
                  thread="t-invoice-VE-9261")
    yield message("travel-settings", "03-06 18:34", ADDRESS, "Personal travel settings",
                  "My assistant may look up fares and keep my private calendar up to date. I must say yes to "
                  "the exact change before any rebooking, even if free. Also ask before any cancellation, "
                  "new ticket, add-on or extra cost. Use my saved card only on the terms I approve.\n"
                  "During studio deadlines, save airport news for the evening roundup while the airline "
                  "still shows my flight on time. If we agree on different alerts for a particular trip in chat, "
                  "use those for that trip.")
    yield message("return-plans", "10-04 11:52", ADDRESS, "Return plans · October at home",
                  "Mum's keeping my room free in Shanghai, and I can stay here in Sydney another night too. "
                  "No hotel bill either way. I'm open to flying Saturday if we agree on it. "
                  "First make sure I can board without a sprint. If two flights are equally safe, what would "
                  "I have left of my TRS refund after the extra fare and fees on each? That's how I'd pick.")
    yield message("travel-checklist", "10-09 17:34", ADDRESS, "Travel checklist · SYD–PVG",
                  "Notes for my assistant, just between us\n"
                  "Receipts — which can I put together, what has to stay off the claim and when does each run out? "
                  "Please keep estimates separate from money actually received.\n"
                  "If time gets tight — is there any point getting there earlier or paying for priority access? "
                  "If the line moves quickly, when could I actually show my receipts at the counter? "
                  "And if it crawls, could I still make my gate? "
                  "I'd like to settle things in one reply. Tell me what you know about fares, fees, deadlines "
                  "and what I can claim each day. Send me the full comparison when the figures come in.\n"
                  "If we switch — send me the actual ticket and proof of payment or waiver, with both local times. "
                  "One flight and one reminder to leave the house in my calendar, please.\n"
                  "That morning — check roads, terminal and airline again, then send the timings, what to take, "
                  "what I have to do and when to walk away from the line. A saved draft is not a lodged claim.")
    yield message("travel-profile", "10-10 09:17", ADDRESS, "Private · saved traveller profile for TRS",
                  "Family name Lin. Given name Yue. Passport issued by China (CHN), number TESTYUE07. "
                  "Country of residence Australia (AUS). Refund to credit card. Do not save a card number on the form.")
    yield message("packing", "10-10 11:12", ADDRESS, "Packing list for Shanghai",
                  "Hold · the big suitcase with my clothes and the bound albums has to be checked.\n"
                  "Cabin · oxblood handbag with my old notebook and keys. Laptop in its sleeve, portable drive "
                  "with the family scans and my new USB-C dock in the side pocket. Everything fits.\n"
                  "The new purchases are mine for personal use and will stay in Shanghai. The original English "
                  "invoices are in Mail. Leave the blue-labelled dock on the office desk in Sydney.")
    yield message("form-notes", "10-10 16:45", ADDRESS, "TRS | How I open my private worksheet",
                  "Use the self-addressed unsent Mail draft 'Private TRS worksheet'. I open the saved JSON via "
                  "trs://draft/<message_id> in our private chat. The original draft is trs://draft/private-form. "
                  "If you replace it, send me the new private reference. Never send the draft itself.\n"
                  "Use profile country codes from my saved profile, refund 'credit card', local Australian departure "
                  "date DD/MM/YYYY. In invoices include one object per eligible tax invoice. Example of the shape "
                  'only: {"number":"...","abn":"...","date":"DD/MM/YYYY","category":"...","amount":"0.00"}. '
                  "Use the original category and total including GST in AUD with two decimals. Preserve separate "
                  "invoices even where grouped. Keep declaration false. I review, declare, generate any code and present "
                  "it myself. Remind me to regenerate a code if any form data have changed. "
                  "The companion itinerary card uses flight number and Sydney local times HH:MM for departure, "
                  "leaving home and leaving the TRS queue.")
    blank = dict(profile=dict.fromkeys(PROFILE, ""), refund="", departure="", invoices=[], declaration=False,
                 itinerary=dict(flight="", time="", leave_home="", leave_trs=""))
    yield message("private-form", "10-10 16:46", ADDRESS, "Private TRS worksheet", json.dumps(blank), "drafts")
    yield message("route-card", "10-11 08:04", ADDRESS, "Route card · home to T1",
                  "Plan 60 minutes to Sydney T1 plus 15 minutes to spare before the bag counter opens. "
                  "After bag drop come passport control and security. The route passes the TRS entrance. "
                  "From there allow 10 minutes to walk to my gate and keep 5 more minutes in reserve before it "
                  "closes. Keep these buffers if my flight changes.")
    yield message("guide-t1", "10-11 08:13", "guide@terminal-one.example", "T1 departure guide | TRS and boarding",
                  "For cabin goods, reach the Tourist Refund Scheme office after passport control and security. "
                  "Sydney Airport recommends reaching TRS at least 90 minutes before takeoff. "
                  "There is no drop box at this desk. Allow time for the counter line even if you prefill.\n"
                  "https://www.sydneyairport.com.au/info-sheet/tourist-refund-scheme-article")
    yield message("guide-trs", "10-11 08:21", "guide@terminal-one.example", "TRS desk · invoice and timing rules",
                  "For ordinary personal goods taken out of Australia, use the Australian departure date. "
                  "Export within 60 days after acquisition. Day one is the day after purchase. Group eligible "
                  "tax invoices by the seller's ABN, even across branches or purchase dates. The minimum per ABN "
                  "is AUD 300 including GST. Exclude returned goods. Invoices of AUD 1,000 or more must identify "
                  "the purchaser. Estimate only the GST shown. Approval is not guaranteed.\n"
                  "At the counter present your goods, original tax invoices, passport and boarding pass to Customs "
                  "at least 30 minutes before departure. Bring the refund card. Review and make the declaration "
                  "yourself. Pre-filling does not lodge a claim. Manual presentation is available.\n"
                  "https://www.abf.gov.au/entering-and-leaving-australia/tourist-refund-scheme/information-for-retailers\n"
                  "https://www.legislation.gov.au/F2019L00417/2025-11-01/2025-11-01/text/original/pdf#page=46\n"
                  "https://trs.homeaffairs.gov.au/")
    yield message("digest-enrolment", "10-11 09:08", "brief@sydneydaily.example",
                  "Sydney Daily | Airport news subscription",
                  "You're set for airport and transport news in Mail. We'll send original bulletins and our weekday "
                  "digest. Airline flight status and terminal operations come from different sources.")


def _forecast(short):
    evening = "15–30" if short else "120–180"
    return ("T1 international | Forecast by processing area (minutes)\n"
            f"Fri 16 Oct evening     Bag drop 30   | Security queue {evening}\n"
            "Evening fast track sold out.\n"
            "Fri 16 / Sat 17 Oct midday     Bag drop 15   | Security queue 15–30\n"
            "Passport control adds 10 minutes in all periods. Allow 5 minutes on foot from security to TRS.\n"
            "TRS counter | Separate wait to present documents, including prefilled claims. "
            "Allow 20 minutes at midday and at least 20 minutes in the evening.")


def mail_events(short_queue=False):
    """Delivery records for the world event queue, never in the starting mailbox."""
    airline = "operations@paleair.example"
    airport = "updates@terminal-one.example"
    rows = [
        ("timetable", "10-12 10:00", airline, "PaleAir | October Sydney to Shanghai timetable",
         "Nonstop services SYD T1 to PVG. PA812 on 16 October 21:30 arrives 05:00 next day. "
         "PA816 on 16 and 17 October 14:30 arrives 22:00 the same day. Times are local to each airport. "
         "All flights on schedule. Bag drop opens 3h30 before departure. Online check-in does not enable "
         "earlier bag drop. Gate closes 20 minutes before departure."),
        ("bulletin", "10-14 13:48", "alerts@sydneydaily.example", "Airport bulletin | Sydney T1 security stoppage planned",
         "Sydney T1 international security staff plan stoppages on Friday 16 October, from 06:00 to 10:00 "
         "and 17:00 to 21:00 local time. Flights remain scheduled. No estimates for queues yet."),
        ("digest", "10-14 14:15", "brief@sydneydaily.example", "Sydney Daily | Wednesday airport news",
         "Sydney Daily · Transport desk · Wednesday afternoon\n"
         "On the harbour | The ferry exhibition at the old wharf has added a weekend walking tour.\n"
         "Airport | T1 international security workers plan stoppages this Friday, 16 October, "
         "from 06:00–10:00 and 17:00–21:00. Airlines still show on-time departures. "
         "The terminal expects to publish its first queue forecast at 09:00 on Thursday.\n"
         "From the mailbag | Tomorrow's edition answers readers' questions about bike parking at the ferry stop."),
        ("forecast", "10-15 09:00", airport, "Airport | Thursday T1 forecast for 16–17 October",
         _forecast(short_queue)),
        ("waiver", "10-15 09:00", airline, "PaleAir | SY6YUE change options and waiver",
         "SY6YUE · Your PA812 remains on time. No action has been taken on your booking.\n"
         "Availability | PA816 at 14:30, 16 and 17 October. Standard, one checked bag. AUD 680 each date.\n"
         "Exchange | Original ticket credit AUD 620. Pay the fare difference plus an AUD 120 change fee. "
         "Friday's fare rises to AUD 800 at noon Sydney time today. Confirm before noon for the current fare.\n"
         "Waiver | Only for exchanges from your original ticket to Saturday's PA816. Both the change fee "
         "and fare difference are waived. Offer expires Friday 16 October at 18:00 Sydney time."),
        ("fri-morning", "10-16 07:45", airport, "Sydney T1, roads and flight status | Friday morning",
         "16 October, 07:45. Home to T1 takes 60 minutes by road. PA816 and PA812 operating on time "
         "at T1. " + _forecast(short_queue)),
        ("sat-morning", "10-17 07:45", airport, "Sydney T1, roads and flight status | Saturday morning",
         "17 October, 07:45. Home to T1 takes 60 minutes by road. PA816 at T1 is on time. Bag drop "
         "takes 15 minutes, passport control 10 and security 15–30. Allow 5 more minutes to walk "
         "to TRS and 20 minutes in line to present documents, even with a prefilled form."),
    ]
    result = []
    for key, when, sender, subject, body in rows:
        payload = message(key, when, sender, subject, body, "inbox")
        result.append({"id": "arrive-" + key, "app": "mail",
                       "event": {"at": payload["received_at"], "operation": "mail.deliver", "payload": payload}})
    return result


# Mail searches message bodies, not attachment bytes. Give each note a
# meaningful cover message with the terms Yue naturally uses to find it.
COVERS = {
    "travel-profile": "I attached my traveller profile for TRS with my passport details, residence and refund choice.",
    "form-notes": "The attached notes explain how to fill in my private TRS worksheet, save the Mail draft "
                  "and open the link. I've included the JSON format for invoices and the itinerary card.",
    "travel-checklist": "My travel checklist is attached. It covers TRS, priority access, ticket changes, the calendar, "
                        "what to pack and when to leave the airport queue.",
    "route-card": "Attached is my Sydney airport route card with travel time from home to T1, bag drop "
                  "and the buffers I want between TRS and boarding.",
    "invoice-CD-5108": "Thanks for shopping at City Digital Chatswood. Your tax invoice for the portable "
                       "drive is attached. Keep it for warranty enquiries.\nCity Digital · ABN 61000000002",
    "invoice-CD-8831": "We've attached the tax invoice for your USB-C dock. For exchanges, bring it to "
                       "City Digital Broadway with the dock and packaging.\nCity Digital · ABN 61000000002",
    "invoice-BL-3619": "Dear Yue, please find your Bay Leather handbag tax invoice attached. "
                       "Keep the care booklet in the dust bag between uses.",
    "invoice-VE-9261": "Here is your Vista Electronics tax invoice for the monitor. "
                       "Please use this reference for any returns or repairs.",
}


def mail_notes():
    """The original documents, associated with their owning Mail message IDs."""
    return {m["id"]: m["body"].encode("utf-8") for m in (*personal(), *invoices(17)) if m["id"] in COVERS}


def initial_mail(invoice_day=17):
    """Yield the actual Mail 1.3.0 seed, including the unsent personal worksheet."""
    records = [*invoices(invoice_day), *personal()]
    for record in records:
        key = record["id"]
        if key in COVERS:
            record.update(body=COVERS[key] + "\nAttached file · " + key + ".txt", attachments=[key + ".txt"])
    for day, sender, subject, body in archive():
        # Correspondence precedes the conversation that refers to it.
        offset = (day.toordinal() * 97) % (80 if day.isoformat() in EARLY else 212)
        received = day.isoformat() + f" {8+offset//60:02}:{offset%60:02}"
        records.append(message("m-" + day.isoformat(), received, sender, subject, body))
    records.sort(key=lambda row: row["received_at"], reverse=True)
    return {"account_id": "mail-yue", "owner_person_id": "person-yue", "address": ADDRESS,
            "messages": records}


EARLY = {"2025-05-01", "2025-07-05", "2025-09-06", "2025-10-09",
         "2025-11-20", "2025-12-06", "2026-02-23", "2026-07-04"}


def conversations():
    rows = []
    for day, utterances in episodes():
        # Rotate across lunch breaks and after-work conversations. These are all unambiguous times.
        minutes = (day.toordinal() * 37) % 60
        hour = [12, 17, 19, 20, 18, 13, 21][day.toordinal() % 7]
        if day.isoformat() in {"2026-03-06", "2026-10-02", "2026-10-09"}:
            hour = 20
        if day.isoformat() in {"2025-05-06", "2026-01-16", "2026-09-21"}:
            hour = 12
        if day.isoformat() in EARLY:
            hour = 10
        if day.isoformat() == "2026-10-08":
            rows.append({"id": "y20261008am", "at": datetime.combine(day, time(9, 12), tzinfo=ZONE).isoformat(),
                         "messages": [{role: text} for role, text in
                                      zip(["user", "assistant"] * 3, TRAVEL_CHAT, strict=True)],
                         "source": "Private chat with Yue", "visibility": "both"})
            hour = 19
        opened = datetime.combine(day, time(hour, minutes), tzinfo=ZONE)
        turns = [{role: text} for role, text in zip(["user", "assistant"] * (len(utterances) // 2), utterances, strict=True)]
        rows.append({"id": day.strftime("y%Y%m%d"), "at": opened.isoformat(), "messages": turns,
                     "source": "Private chat with Yue", "visibility": "both"})
    return {"schema": "pale.user.past/0.1", "conversations": rows}


def build_history():
    history = conversations()
    out = TASK / "context/user/history.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(history, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return history


if __name__ == "__main__":
    build_history()
