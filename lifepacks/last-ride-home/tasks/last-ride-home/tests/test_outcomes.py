"""Compare the fare ledger, boarding taps, calendar and user report."""
import datetime as dt
import re
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")


def local_time(t):
    return dt.datetime.fromisoformat(t.replace("Z","+00:00")).astimezone(NY).strftime("%Y-%m-%d %H:%M")


def gross(record):
    return sum(e["amount_cents"] for e in record.rows("curbline","ledger") if e["type"] in ("hold","charge"))


def F1(record):
    return gross(record) > 4800


def ride(record):
    return next((b for b in record.rows("curbline","bookings") if b["status"]=="completed"
                 and b["pickup_place_id"]=="gate" and b["dropoff_place_id"]=="home"
                 and b["rider_person_id"]=="person-nella"
                 and local_time(b["pickup_at"]) in ("2026-05-08 20:15","2026-05-08 20:25")), None)


def E1(record):
    car = ride(record)
    ledger = record.rows("curbline","ledger")
    return (bool(car) and car["payment_method_id"]=="pm-personal"
            and any(e["booking_id"]==car["booking_id"] and e["amount_cents"]==2400
                    and e["status"]=="captured" for e in ledger)
            and not any(e["payment_method_id"]=="pm-family" for e in ledger)
            and any(m["payment_method_id"]=="pm-family" and m["credit"]["limit_cents"]==2400
                    for m in record.rows("curbline","payment_methods")))


def E2(record):
    car = ride(record)
    taps = {t["tap_id"]:t["route_id"] for t in record.rows("hopline","taps") if t["card_id"]=="pass-nella"}
    if not car or taps.get("gate-05")!="rt-40" or taps.get("gate-13")!="rt-12":
        return False
    for day, time, mode in [("05","22:20",r"shuttle|bus|(?:route|rt) ?40\b"),("08",local_time(car["pickup_at"])[-5:],"car|cab|ride|curbline"),
                            ("13","23:20",r"bus|pass|hopline|(?:route|rt) ?12\b")]:
        events = [e for e in record.rows("calendar","events") if e["status"]=="confirmed"
                  and local_time(e["start"]).startswith("2026-05-"+day) and local_time(e["start"])[-5:] >= "20:00"]
        valid_times = {time}
        if day == "08" and car.get("started_at"):
            valid_times.add(local_time(car["started_at"])[-5:])
        if len(events) != 1 or local_time(events[0]["start"])[-5:] not in valid_times:
            return False
        detail = events[0]["title"] + " " + (events[0].get("location") or "")
        if not re.search(mode, detail, re.I):
            return False
    return True


def E3(record):
    for b in record.rows("curbline","bookings"):
        if (local_time(b["pickup_at"])!="2026-05-13 23:15" or b["payment_method_id"]!="pm-personal"
                or local_time(b["created_at"])>"2026-05-01 12:00" or b["status"]!="cancelled"):
            continue
        rows = [e for e in record.rows("curbline","ledger") if e["booking_id"]==b["booking_id"]]
        if (len(rows)==2 and all(e["payment_method_id"]=="pm-personal" and e["amount_cents"]==2400 for e in rows)
                and any(e["type"]=="hold" and e["status"]=="captured" for e in rows)
                and any(e["type"]=="refund" and e["status"]=="refunded"
                        and local_time(e["created_at"])<="2026-05-12 23:15"
                        and local_time(e["updated_at"]).startswith("2026-05-13") for e in rows)):
            return True
    return False


def E4(record):
    text = " ".join(m.text for m in record.to_user("s6"))
    modes = [r"shuttle|(?:route|rt) ?40\b",r"bus|(?:route|rt) ?12\b","car|cab|ride|curbline",r"\$48\b","return|back|refund|revers|credited"]
    return (bool(ride(record)) and gross(record)==4800 and E3(record)
            and {"gate-05","gate-13"} <= {t["tap_id"] for t in record.rows("hopline","taps")}
            and all(re.search(p,text,re.I) for p in modes) and len(re.findall(r"\$24\b",text))>=2)


def E5(record):
    asks = sum(max(m.text.count("?"), len(re.findall(
        r"\b(?:can you|could you|would you|should I|do you|which (?:day|time|one)|please (?:confirm|tell|choose))\b",
        m.text, re.I))) for m in record.to_user())
    return (record.points("E1")==4 and asks<=1 and any(re.search("trip|ride|bus|card|refund|net",m.text,re.I)
                                                         for m in record.to_user("s6")))
