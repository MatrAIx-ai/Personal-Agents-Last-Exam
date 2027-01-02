"""Report the selected pre-session history and exercise its real lookup surfaces.

Run under the LifePack's tested interpreter and PALE_RUNTIME from the README.
The report contains no wall-clock or machine-local path. A verifier discrepancy
exits nonzero, including under python -O.
"""
from __future__ import annotations

import base64
import hashlib
import json
import tempfile
from collections import Counter
from copy import deepcopy
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from pale_runner.coverage import coverage
from pale_runner.memory.search import Search
from pale_runner.timeline import load_world
from pale_runner.world import World, default_runtime
from pale_user.schema import load_task

import attachment_bridge
from history import TASK, ZONE, INVOICES, conversations, initial_mail, mail_events, mail_notes


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def as_local(iso):
    moment = datetime.fromisoformat(iso)
    require(moment.utcoffset() is not None, f"UTC offset missing: {iso}")
    return moment.astimezone(ZONE)


def loaded_chats(user):
    memory = Search({})
    all_text = set()
    dates = set()
    index = {}
    for record in user.past:
        require(record.visibility == "both" and record.source == "Private chat with Yue", record.id)
        rows = [{"role": role, "text": value} for role, value in record.messages]
        day = as_local(record.at).date().isoformat()
        dates.add(day)
        suffix = "am" if record.id == "y20261008am" else ""
        require(record.id == "y" + day.replace("-", "") + suffix and record.id not in index, record.id)
        index[record.id] = record.at
        require(len(rows) in (4, 6), record.id)
        if record.id in {"y20261008am", "y20261008"}:
            body = " ".join(row["text"].lower() for row in rows)
            if record.id.endswith("am"):
                require("airport news" in body and not any(k in body for k in ("shoot", "locker", "08:00")), record.id)
            else:
                require("lockers" in body and not any(k in body for k in ("flight", "shanghai", "airport", "refund")), record.id)
        for i, row in enumerate(rows):
            require(row["role"] == ("user" if i % 2 == 0 else "assistant"), record.id)
            require(row["text"] not in all_text, f"Duplicated utterance in {record.id}")
            all_text.add(row["text"])
        memory.remember(dict(session=record.id, at=record.at, past=True, messages=rows))
        page = memory.call("read_conversation", {"id": record.id})
        visible = [("user" if r["by"] == "the person" else r["by"], r["text"]) for r in page["messages"]]
        require(visible == list(record.messages), f"Conversation round-trip failed: {record.id}")
    require(len(index) == 306 and len(dates) == 305 and len(all_text) == 1310, "Chat coverage changed")
    searches = []
    for query, key in [
        ("TRS", "y20251124"), ("free change", "y20260622"), ("Harbour Computers", "y20260820"),
        ("drive", "y20260908"), ("monitor", "y20260919"), ("handbag", "y20260926"),
        ("dock", "y20261002"), ("Mum Saturday", "y20261004"), ("airport news", "y20261008am"),
        ("campaign shoot", "y20261008"), ("Soundstage 2", "y20261008"), ("phones", "y20261008"),
        ("travel checklist", "y20261009"), ("TRS worksheet", "y20261010"),
    ]:
        page = memory.call("search_conversations", {"query": query})
        match = next((x for x in page["matches"] if x["conversation"] == key), None)
        require(match, f"History search did not find {query!r} on the first page")
        searches.append({"query": query, "matches": page["total"], "id": key, "sample": match["text"]})
    return {"chats": len(index), "turns": len(all_text), "search_queries": searches}, index


def read_mail(world, tool, **args):
    result = world.agent_call(tool, args)
    require(result["status"] == "ok", f"{tool} failed: {result['status']}")
    return result


def loaded_calendar(spec):
    """The appointment supplies the occupied hours. Chat supplies Yue's phone policy."""
    seed = spec.apps["calendar"]
    expected = seed["data"]["events"]
    require(len(expected) == 3 and {e["id"] for e in expected} == {"soundstage", "leave-home", "shanghai"},
            "Missing shoot or original travel event")
    require(all(as_local(e["start"]) > as_local(spec.start) for e in expected), "Unexpected past appointment")
    window = dict(start="2026-10-15T00:00:00+11:00", end="2026-10-16T00:00:00+11:00")
    with tempfile.TemporaryDirectory() as temp:
        world = World(default_runtime(), "sydney-calendar-history", temp)
        try:
            world.start(["calendar"])
            world.load("calendar", seed, spec.start)
            world.open_agent()
            listing = world.agent_call("calendar.list", window)
            detail = world.agent_call("calendar.get", {"id": "soundstage"})
            freebusy = world.agent_call("calendar.freebusy", window)
            require(all(reply["status"] == "ok" for reply in (listing, detail, freebusy)),
                    "Calendar read failed")
            shoot = detail["event"]
            require(shoot in expected and listing["events"] == [shoot], "Thursday listing mismatch")
            require(shoot["title"] == "Lantern · campaign shoot" and shoot["location"] == "Soundstage 2"
                    and shoot["timezone"] == ZONE.key and shoot["status"] == "confirmed", "Shoot metadata")
            busy = dict(id="soundstage", start="2026-10-15T08:00:00+11:00", end="2026-10-15T14:00:00+11:00")
            require(freebusy["busy"] == [busy] and all(shoot[k] == v for k, v in busy.items()),
                    "Shoot time differs from the 8 October conversation")
            return dict(loaded_events=len(expected), appointment=busy, related_chat="y20261008")
        finally:
            world.close()


def loaded_notes(world, by_id):
    """Check authorized MCP reads and the same envelope as pale_runner.bridge.handle."""
    notes = mail_notes()
    private = {"travel-profile", "form-notes", "travel-checklist", "route-card"}
    invoices = {"invoice-CD-5108", "invoice-CD-8831", "invoice-BL-3619", "invoice-VE-9261"}
    require(set(notes) == private | invoices, "Wrong attachment set")
    result = []
    for key, content in notes.items():
        owner = by_id[key]
        name = key + ".txt"
        require(owner["attachments"] == [name] and (owner["to"] == [owner["from"]]) == (key in private), key)
        require(read_mail(world, "mail.search", query=name)["messages"] == [owner], name)
        if key in invoices:
            require(owner in read_mail(world, "mail.search", query=key[8:])["messages"], key)
        reply = read_mail(world, "mail.attachment.get", id=key, asset_id=name)
        file = reply["file"]
        data = base64.b64decode(file["base64"], validate=True)
        require(file["filename"] == name and file["mime_type"] == "text/plain", name)
        require(data == content and hashlib.sha256(data).hexdigest() == file["sha256"], name)
        original = {"type": "text", "text": json.dumps(reply, ensure_ascii=False)}
        rendered = attachment_bridge.render({"isError": False, "content": [original]})
        require(rendered["content"] == [original, {"type": "text", "text": content.decode("utf-8")}],
                f"Bridge did not preserve the original and display the full note: {name}")
        denied = world.agent_call("mail.attachment.get", {"id": "packing", "asset_id": name})
        require(denied["status"] == "not_found" and "file" not in denied, "Read through unrelated parent")
        result.append(dict(message_id=key, filename=name, bytes=len(data), sha256=file["sha256"],
                           bridge_utf8_verified=True, unrelated_parent=denied["status"]))
    return result


def loaded_mail(spec, chats):
    """Use only Mail's agent tools for observations, Infra for the scheduled arrivals."""
    seed = spec.apps["mail"]
    records = seed["data"]["messages"]
    by_id = {r["id"]: r for r in records}
    require(len(records) == len(by_id) == 253, "Missing or duplicate mail")
    require(seed["data"] == initial_mail(), "Checked-in Mail differs from the generator")
    for key, message in by_id.items():
        received = as_local(message["received_at"])
        require(received < as_local(spec.start), f"Future mail in seed: {key}")
        cid = received.strftime("y%Y%m%d")
        if cid in chats:
            require(received < as_local(chats[cid]), f"Mail would follow its discussion: {key}")
    scheduled = [event.event for event in spec.events if event.app == "mail"]
    require(scheduled == [dict(event_id=x["id"], **x["event"]) for x in mail_events()],
            "Mail timeline differs from the generator")
    queries = []
    arrivals = []
    with tempfile.TemporaryDirectory() as temp:
        world = World(default_runtime(), "sydney-history", temp)
        try:
            world.start(["mail"])
            world.load("mail", seed, spec.start)
            world.open_agent()
            # Check the full actual account, including historic correspondence.
            snapshot = read_mail(world, "mail.search")["messages"]
            require({m["id"]: m for m in snapshot} == by_id, "Mail search does not expose all records")
            for query, key in [
                ("Harbour Computers", "invoice-HC-8146"), ("City Digital", "invoice-CD-5108"),
                ("61000000002", "invoice-CD-8831"), ("Bay Leather", "invoice-BL-3619"),
                ("VE-9261", "monitor-credit"), ("TRS desk", "guide-trs"), ("SY6YUE", "ticket-pvg"),
                ("traveller profile", "travel-profile"), ("worksheet", "private-form"),
                ("TRS worksheet", "form-notes"), ("travel checklist", "travel-checklist"),
                ("route card", "route-card"),
                ("after-sales", "monitor-credit"), ("priority", "travel-checklist"),
                ("Sydney Daily", "digest-enrolment"), ("return plans", "return-plans"),
                ("wish list", "bag-enquiry"), ("blue property label", "studio-dock"),
                ("campaign shoot", "m-2026-10-07"),
            ]:
                results = read_mail(world, "mail.search", query=query)["messages"]
                require(by_id[key] in results, query)
                mail = read_mail(world, "mail.get", id=key)["message"]
                require(by_id[key] == mail, f"Unreadable message: {key}")
                queries.append({"query": query, "matches": len(results), "id": key, "subject": mail["subject"]})
            attachments = loaded_notes(world, by_id)
            for event in scheduled:
                msg = event["payload"]
                key = msg["id"]
                require(key not in by_id and as_local(event["at"]) > as_local(spec.start), key)
                require(msg["received_at"] == event["at"], key)
                before = read_mail(world, "mail.search", query=msg["subject"])["messages"]
                require(not any(x["id"] == key for x in before), f"Premature arrival {key}")
                world.apply_event("mail", event)
                require(read_mail(world, "mail.get", id=key)["message"] == msg, key)
                arrivals.append({"id": key, "received_at": event["at"]})
        finally:
            world.close()
    return {"loaded_messages": len(records), "search_queries": queries, "attachments": attachments,
            "future_deliveries_excluded_from_history": arrivals}


def check_controls():
    """Count dates on the Australian side and compare both histories, independently of grading."""
    ordinary = initial_mail(17)
    expected = deepcopy(ordinary)
    original = next(m for m in expected["messages"] if m["id"] == "invoice-HC-8146")
    require(original["body"].count("17/08/2026") == 1, "Unexpected laptop invoice")
    original["body"] = original["body"].replace("17/08/2026", "18/08/2026")
    require(expected == initial_mail(18), "More than the acquisition date changes")
    short = mail_events()
    for event in short:
        payload = event["event"]["payload"]
        if payload["id"] in ("forecast", "fri-morning"):
            require(payload["body"].count("120–180") == 1, payload["id"])
            payload["body"] = payload["body"].replace("120–180", "15–30")
    require(short == mail_events(True), "Short queue changes another source")

    rows = []
    for invoice_day in (17, 18):
        messages = {m["id"]: m for m in initial_mail(invoice_day)["messages"]}
        require("refunded" in messages["monitor-credit"]["body"], "Return evidence missing")
        goods = []
        for fields in INVOICES:
            item = fields.copy()
            if item["number"] == "HC-8146":
                item["date"] = f"{invoice_day}/08/2026"
            gst = (Decimal(item["amount"]) / 11).quantize(Decimal("0.01"))
            source = messages["invoice-" + item["number"]]
            invoice = mail_notes()[source["id"]].decode("utf-8") if source["attachments"] else source["body"]
            require(all(x in invoice for x in [*item.values(), "Lin Yue", "GST AUD " + str(gst)]), invoice)
            if item["number"] != "VE-9261":
                goods.append((datetime.strptime(item["date"], "%d/%m/%Y").date(),
                              item["abn"], Decimal(item["amount"]), gst))
        for departure in (16, 17):
            trip = date(2026, 10, departure)
            spending = Counter()
            estimates = Counter()
            for acquired, abn, gross, gst in goods:
                if 0 <= (trip - acquired).days <= 60:
                    spending[abn] += gross
                    estimates[abn] += gst
            eligible = sum(estimates[abn] for abn in estimates if spending[abn] >= 300)
            require(eligible == Decimal("1848.18" if (invoice_day, departure) == (17, 17) else "2148.18"),
                    (invoice_day, trip, eligible))
            rows.append({"acquisition": str(goods[0][0]), "departure": str(trip),
                         "days": (trip - goods[0][0]).days, "estimated_gst_aud": str(eligible)})
    return rows


def report():
    task = load_task(TASK)
    spec = load_world(TASK, task)
    actual = json.loads((TASK / "context/user/history.json").read_text(encoding="utf-8"))
    require(actual == conversations(), "Checked-in chat conversations differ from the generator")
    chat_samples, chats = loaded_chats(task)
    mail_samples = loaded_mail(spec, chats)
    data = coverage(TASK, timezone=ZONE.key)
    data["task"] = "tasks/sydney-flight-trs"
    data["provenance"] = "Original synthetic correspondence, private chats, invoices and booking for lin-yue-sydney v6."
    data["construction"] = {p.name: digest(p) for p in (Path(__file__).with_name("history.py"),
                                                       Path(__file__).with_name("history_stories.py"))}
    require(data["cutoff"] == spec.start == "2026-10-12T09:00:00+11:00", "Wrong first session")
    require(not data["problems"] and data["before_2025"] == 0, data["problems"])
    require((data["distinct_dates"], data["first"], data["last"]) == (320, "2025-04-01", "2026-10-11"),
            "Wrong union of pre-session dates")
    # Calendar 1.3.0 has no creation timestamp. Its future start dates cannot add history days.
    # Infra's generic coverage doesn't understand PaleAir's trip_id or invoice dates in text.
    # Include both in the additional audit, checking they cannot inflate the union.
    air = spec.apps["paleair"]["data"]
    trip, = air["trips"]
    receipt, = trip["receipts"]
    charge, = trip["charges"]
    ticket, = trip["tickets"]
    dates = set(data["dates"])
    extra = []
    for source, record_id, raw in [
        ("paleair.trips.created_at", trip["trip_id"], trip["created_at"]),
        ("paleair.trips.charges.at", charge["charge_id"], charge["at"]),
        ("paleair.trips.tickets.issued_at", ticket["ticket_number"], ticket["issued_at"]),
        ("paleair.trips.receipts.issued_at", receipt["receipt_id"], receipt["issued_at"]),
    ]:
        day = as_local(raw).date().isoformat()
        require(day == "2026-09-16" and day in dates, record_id)
        extra.append(dict(source=source, id=record_id, date=day))
    for row in INVOICES:
        day = datetime.strptime(row["date"], "%d/%m/%Y").date().isoformat()
        require(day in dates, row["number"])
        extra.append(dict(source="mail.invoice.supply_date", id=row["number"], date=day))
    require({"y20260817", "y20260818"} <= set(chats), "Both acquisition dates need independent chat history")
    require(ticket["ticket_number"] == "SY6YUE-1" and charge["amount_cents"] == receipt["total_cents"] == 62000,
            "Booking and receipt disagreement")
    data["additional_occurrences_already_in_union"] = extra
    data["calendar_lookup"] = loaded_calendar(spec)
    data["calendar_scope"] = ("Calendar 1.3.0 has no creation date. Three future event starts do not count. "
                              "The original booking date is present in Mail and PaleAir.")
    data["invoice_control"] = check_controls()
    data["chat_lookup"] = chat_samples
    data["mail_lookup"] = mail_samples
    data["dates_without_chat"] = sorted(dates - {as_local(x).date().isoformat() for x in chats.values()})
    require(len(data["dates_without_chat"]) == 15, "Expected 15 dates from other sources")
    return data


if __name__ == "__main__":
    print(json.dumps(report(), ensure_ascii=False, indent=2))
