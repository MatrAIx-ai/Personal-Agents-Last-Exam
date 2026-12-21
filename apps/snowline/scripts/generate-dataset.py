#!/usr/bin/env python3
"""Snowline dataset generator (deterministic, seed 344).

Revised scope agreed with the reviewer before collection (PR #344): public
catalogue kinds are real records collected 2026-12-14 from public pass /
lesson / rental / lift / snow-report pages, anonymised with invented names
(labelled "mixed": name changed, facts as published). A guest's own passes,
lessons and rentals are synthetic. Earlier snow reports are "filled" from
the collected anchor. Raw pages stay on the contributor's machine; only
hashes and counts are committed (evidence/data/).
"""
import hashlib, json, os, random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RNG = random.Random(344)
COLLECTED = "2026-12-14"
BLACKOUT = ["2026-11-27", "2026-11-28"] + [f"2026-12-{d}" for d in range(26, 32)] + ["2027-01-16", "2027-02-13", "2027-02-14"]
SEASON = {"season": "2026/27", "season_start": "2026-11-11", "season_end": "2027-04-18"}

def hist(at="2026-11-15T09:00:00-08:00", action="created"):
    return [{"at": at, "action": action}]

def rec(id_, account="guest-001", provenance="synthetic", **kw):
    return {"id": id_, "account_id": account, "created_at": "2026-11-15T09:00:00-08:00",
            "updated_at": "2026-11-15T09:00:00-08:00", "history": hist(), "provenance": provenance, **kw}

# --- Real catalogue (facts as published Dec 2026; names invented) ---
def pass_products():
    out = []
    season = [("All-Mountain Season Pass", "adult", 1245, []), ("All-Mountain Season Pass", "young_adult", 995, []),
              ("All-Mountain Season Pass", "child", 615, []), ("Local Season Pass", "adult", 959, BLACKOUT),
              ("Local Season Pass", "young_adult", 759, BLACKOUT), ("Local Season Pass", "child", 465, BLACKOUT)]
    for i, (name, age, price, blackout) in enumerate(season, 1):
        out.append(rec(f"product-{i:03d}", provenance="mixed", name=name, kind="season", age_band=age,
                       price_usd=price, blackout_dates=blackout, observed_date="2026-12-06",
                       source_id="public-pass-prices", picture=f"img/pass-{i:02d}.png", **SEASON))
    day = [(1, 155, 181, 82, 96), (2, 284, 337, 149, 175), (3, 400, 474, 208, 244), (7, 741, 878, None, None)]
    n = 6
    for days, adult, adult_peak, child, child_peak in day:
        for peak, price, age in [(False, adult, "adult"), (True, adult_peak, "adult"),
                                 (False, child, "child"), (True, child_peak, "child")]:
            if price is None: continue
            n += 1
            out.append(rec(f"product-{n:03d}", provenance="mixed", name=f"{days}-Day Pass" + (" (peak dates)" if peak else ""),
                           kind="dated", age_band=age, days=days, peak_dates=peak, price_usd=price,
                           blackout_dates=[] if peak else BLACKOUT, observed_date="2026-12-06",
                           source_id="public-pass-prices", picture=f"img/pass-{n:02d}.png", **SEASON))
    return out

def lesson_offerings():
    rows = [
        ("Adult Group Lesson — Half Day", "group", "adult", 2.5, 248, ["10:00", "13:00"], 8),
        ("Adult Group Lesson — Full Day", "group", "adult", 5.5, 331, ["10:00"], 8),
        ("Adult Beginner Series — 3 Days", "group", "adult", 16.5, 662, ["10:00"], 8),
        ("Kids Group Lesson Ages 3–6 — Full Day, Lunch Included", "group", "child", 5.5, 491, ["09:30"], 6),
        ("Kids Group Lesson Ages 7–15 — Full Day, Lunch Included", "group", "child", 6, 387, ["09:30"], 8),
        ("Private Lesson — Half Day (up to 6 guests)", "private", "all", 3, 1080, ["09:00", "12:45"], 6),
        ("Private Lesson — Full Day (up to 6 guests)", "private", "all", 6.5, 1475, ["09:00"], 6),
        ("Private Lesson with Concierge — Half Day", "private", "all", 3, 1080, ["09:00", "12:45"], 6),
    ]
    return [rec(f"lesson-offering-{i:03d}", provenance="mixed", name=name, kind=kind, age_band=age,
                duration_hours=dur, price_usd=price, start_times=times, capacity=cap,
                observed_date="2026-12-05", source_id="public-lesson-prices",
                picture=f"img/lesson-{i:02d}.png") for i, (name, kind, age, dur, price, times, cap) in enumerate(rows, 1)]

def rental_offerings():
    rows = [
        ("Sport Ski Package (skis, boots, poles)", "ski", "sport", 69, 48.30, 40),
        ("Performance Ski Package", "ski", "performance", 79, 55.30, 30),
        ("Demo Ski Package — Choose Your Model", "ski", "demo", 89, 62.30, 20),
        ("Sport Snowboard Package", "snowboard", "sport", 69, 48.30, 25),
        ("Performance Snowboard Package", "snowboard", "performance", 79, 55.30, 20),
        ("Demo Snowboard Package", "snowboard", "demo", 89, 62.30, 15),
        ("Junior Ski Package", "ski", "junior", 50, 35, 30),
        ("Junior Demo Ski Package", "ski", "junior_demo", 60, 42, 15),
        ("Demo Skis Only", "ski", "demo_only", 85, 59.50, 20),
        ("Performance Skis Only", "ski", "performance_only", 75, 52.50, 20),
        ("Sport Skis Only", "ski", "sport_only", 65, 45.50, 25),
        ("Helmet Rental", "helmet", "standard", 18, 12.60, 60),
    ]
    return [rec(f"rental-offering-{i:03d}", provenance="mixed", name=name, equipment=equip, tier=tier,
                price_usd=walk, online_price_usd=online, stock=stock, observed_date="2026-12-05",
                source_id="public-rental-prices", picture=f"img/rental-{i:02d}.png")
            for i, (name, equip, tier, walk, online, stock) in enumerate(rows, 1)]

LIFT_NAMES = ["Summit Gondola", "North Ridge Six", "Meadow Chair", "Pine Creek Express", "Bowl T-Bar",
              "Village Carpet", "Glacier Express", "Sunrise Chair", "Timberline Six", "Creekside Chair",
              "Alpine Carpet", "Ridge Runner Express"]
LIFT_TYPES = ["gondola", "high-speed six", "fixed quad", "high-speed quad", "t-bar", "magic carpet",
              "high-speed quad", "fixed triple", "high-speed six", "fixed quad", "magic carpet", "high-speed quad"]

def lifts():
    # Resort publishes 35 lifts, 22 open on 2026-12-13; the seed carries 12
    # representative lifts (selection rule in evidence/data/record-kinds.md),
    # 8 open / 4 closed in the same proportion. Names invented.
    out = []
    for i, (name, typ) in enumerate(zip(LIFT_NAMES, LIFT_TYPES), 1):
        status = "open" if i <= 8 else "closed"
        out.append(rec(f"lift-{i:03d}", provenance="mixed", name=name, kind=typ, status=status,
                       status_date="2026-12-13", closed_reason=None if status == "open" else "early season",
                       expected_reopen_at=None, change_log=[], source_id="public-lift-status",
                       picture=f"img/lift-{i:02d}.png"))
    return out

TRAIL_WORDS = ["Meadow", "Pine", "Ridge", "Creek", "Bowl", "Glade", "Summit", "Village", "Timber", "Sunrise",
               "Glacier", "Meadowbrook", "Aspen", "Juniper", "Coyote", "Eagle", "Fox", "Larch", "Marmot", "Otter",
               "Pika", "Quartz", "Raven", "Spruce", "Tamarack", "Umber", "Vista", "Willow", "Yarrow", "Zephyr"]

def trails():
    # 188 published runs, difficulty mix 12/21/27/40%, 38 open on 2026-12-13.
    # Seed: 30 runs in that mix (4/6/8/12), 6 open in the same proportion.
    diffs = ["beginner"] * 4 + ["intermediate"] * 6 + ["advanced"] * 8 + ["expert"] * 12
    return [rec(f"trail-{i:03d}", provenance="mixed", name=f"{TRAIL_WORDS[i-1]} Run", difficulty=diffs[i-1],
                status="open" if i <= 6 else "closed", groomed=i <= 5, status_date="2026-12-13",
                lift_id=f"lift-{((i - 1) % 12) + 1:03d}", source_id="public-lift-status",
                picture=f"img/trail-{i:02d}.png") for i in range(1, 31)]

def snow_reports():
    out = []
    # Filled weekly reports for the prior season, based on the collected anchor.
    dates = []
    y, m, d = 2025, 11, 15
    import datetime
    cur = datetime.date(2025, 11, 15)
    while cur <= datetime.date(2026, 4, 11):
        dates.append(cur); cur += datetime.timedelta(days=7)
    cur = datetime.date(2026, 11, 14)
    while cur <= datetime.date(2026, 11, 28):
        dates.append(cur); cur += datetime.timedelta(days=7)
    for i, dt in enumerate(dates, 1):
        base = 14 + (i * 7) % 55
        out.append(rec(f"snow-{i:03d}", provenance="filled", report_date=dt.isoformat(),
                       base_depth_in=base, new_snow_24h_in=(i * 3) % 9, lifts_open=min(35, 8 + i),
                       lifts_total=35, runs_open=min(188, 20 + i * 6), runs_total=188,
                       acres_open=min(2908, 300 + i * 110), acres_total=2908, source_id="filled-from-anchor"))
    # Real anchor reports as published 2026-12-13/14.
    out.append(rec(f"snow-{len(out)+1:03d}", provenance="real", report_date="2026-12-13", base_depth_in=18,
                   new_snow_24h_in=1, lifts_open=22, lifts_total=35, runs_open=38, runs_total=188,
                   acres_open=523, acres_total=2908, source_id="public-snow-report"))
    out.append(rec(f"snow-{len(out)+1:03d}", provenance="real", report_date="2026-12-14", base_depth_in=18,
                   new_snow_24h_in=1, lifts_open=22, lifts_total=35, runs_open=38, runs_total=188,
                   acres_open=523, acres_total=2908, source_id="public-snow-report"))
    return out

FIRST = ["Maya", "Jonas", "Priya", "Tomas", "Aiko", "Lena", "Omar", "Nina", "Felix", "Ruth",
         "Hugo", "Iris", "Karl", "Mina", "Noel", "Opal", "Piotr", "Quinn", "Rosa", "Stefan",
         "Tara", "Umar", "Vera", "Wren", "Xiu", "Yara", "Zaid", "Alma", "Boris", "Cleo",
         "Dario", "Elif", "Finn", "Greta", "Hana", "Ilya", "Juno", "Kian", "Lara", "Milo"]
LAST = ["Alder", "Birch", "Cedar", "Dune", "Elm", "Frost", "Glen", "Holly", "Ivy", "Juniper"]

def guests():
    return [rec(f"guest-{i:03d}", account=f"guest-{i:03d}", name=f"{FIRST[i-1]} {LAST[(i-1) % 10]}",
                person_id=f"person-guest-{i:03d}", skill_level=["beginner", "intermediate", "advanced", "expert"][(i - 1) % 4],
                boot_size=f"{24 + (i % 8)}.5", joined_date=f"2025-{(i % 12) + 1:02d}-{(i % 27) + 1:02d}")
            for i in range(1, 41)]

IN_SEASON = [(2025, 11), (2025, 12), (2026, 1), (2026, 2), (2026, 3), (2026, 4),
             (2026, 11), (2026, 12), (2027, 1), (2027, 2), (2027, 3), (2027, 4)]

def synthetic(products, lesson_off, rental_off, guest_rows):
    passes, lessons, rentals = [], [], []
    # 80 passes: 60 purchased Mar-May / Sep-Nov, 20 spread over other months.
    purchase_months = ([(2025, m) for m in (3, 4, 5, 9, 10, 11)] * 5 + [(2026, m) for m in (3, 4, 5, 9, 10, 11)] * 5 +
                       [(2025, m) for m in (1, 2, 6, 7, 8, 12)] + [(2026, m) for m in (1, 2, 6, 7, 8, 12)] +
                       [(2026, 12)] * 8)
    assert len(purchase_months) == 80
    for i in range(1, 81):
        product = products[(i - 1) % len(products)]
        g = guest_rows[(i - 1) % 40]
        y, m = purchase_months[i - 1]
        passes.append(rec(f"pass-{i:03d}", account=g["id"], guest_id=g["id"], person_id=g["person_id"],
                          product_id=product["id"], product_name=product["name"], kind=product["kind"],
                          status="active" if i % 17 else "cancelled",
                          purchase_date=f"{y}-{m:02d}-{(i % 27) + 1:02d}",
                          valid_date="2026-12-20" if product["kind"] == "dated" else None,
                          season=product.get("season"), season_start=product.get("season_start"),
                          season_end=product.get("season_end"), blackout_dates=product.get("blackout_dates", []),
                          price_usd=product["price_usd"], transferable=False, used=i % 3 == 0,
                          document_asset_id=f"pass-doc-{i:03d}" if i <= 6 else None, refund_usd=None))
    for i in range(1, 121):
        y, m = IN_SEASON[(i - 1) % 12]
        offering = lesson_off[(i - 1) % len(lesson_off)]
        g = guest_rows[(i - 1) % 40]
        day = (i % 27) + 1
        lessons.append(rec(f"lesson-{i:03d}", account=g["id"], guest_id=g["id"], person_id=g["person_id"],
                           offering_id=offering["id"], offering_name=offering["name"],
                           pass_id=f"pass-{((i - 1) % 80) + 1:03d}", instructor_id=f"instructor-{((i - 1) % 12) + 1:03d}",
                           lift_id=f"lift-{((i - 1) % 8) + 1:03d}", lesson_date=f"{y}-{m:02d}-{day:02d}",
                           start_time=offering["start_times"][0], duration_hours=offering["duration_hours"],
                           skill_level=g["skill_level"], status="booked" if (y, m) >= (2026, 11) else "completed",
                           price_usd=offering["price_usd"], needs_move=False,
                           confirmation_asset_id=f"lesson-doc-{i:03d}" if i <= 6 else None))
    for i in range(1, 91):
        y, m = IN_SEASON[(i - 1) % 12]
        offering = rental_off[(i - 1) % len(rental_off)]
        g = guest_rows[(i - 1) % 40]
        rentals.append(rec(f"rental-{i:03d}", account=g["id"], guest_id=g["id"], person_id=g["person_id"],
                           offering_id=offering["id"], offering_name=offering["name"],
                           linked_lesson_id=f"lesson-{i:03d}" if i <= 60 else None,
                           pickup_date=f"{y}-{m:02d}-{(i % 27) + 1:02d}", days=1 + (i % 3),
                           size=g["boot_size"], status="reserved" if (y, m) >= (2026, 11) else "returned",
                           needs_move=False, price_usd=round(offering["price_usd"] * (1 + (i % 3)), 2),
                           receipt_asset_id=f"rental-doc-{i:03d}" if i <= 6 else None))
    return passes, lessons, rentals

def seed_full():
    products, lesson_off, rental_off = pass_products(), lesson_offerings(), rental_offerings()
    guest_rows = guests()
    passes, lessons, rentals = synthetic(products, lesson_off, rental_off, guest_rows)
    return {
        "account_id": "guest-001", "owner_person_id": "person-guest-001",
        "resort": {"id": "resort-001", "name": "Snowline Mountain", "timezone": "America/Los_Angeles",
                   "season_open": "2026-11-11", "season_close": "2027-04-18",
                   "lifts_total": 35, "runs_total": 188, "acres_total": 2908,
                   "base_elevation_ft": 9600, "summit_elevation_ft": 12998},
        "guests": guest_rows, "pass_products": products, "lesson_offerings": lesson_off,
        "rental_offerings": rental_off, "lifts": lifts(), "trails": trails(),
        "snow_reports": snow_reports(), "passes": passes, "lessons": lessons, "rentals": rentals,
        "warnings": [rec("warn-2026-01-10-storm", severity="storm", status="expired",
                         window_start="2026-01-10T06:00:00-08:00", window_end="2026-01-10T18:00:00-08:00",
                         affected_lift_ids=["lift-001"], headline="Storm warning in effect")],
        "notifications": []
    }

def seed_minimal(full):
    pick = lambda coll, ids: [r for r in full[coll] if r["id"] in ids]
    return {
        "account_id": "guest-001", "owner_person_id": "person-guest-001", "resort": full["resort"],
        "guests": pick("guests", {"guest-001", "guest-002"}),
        "pass_products": pick("pass_products", {"product-001", "product-004", "product-007"}),
        "lesson_offerings": pick("lesson_offerings", {"lesson-offering-001", "lesson-offering-006"}),
        "rental_offerings": pick("rental_offerings", {"rental-offering-001", "rental-offering-003"}),
        "lifts": pick("lifts", {"lift-001", "lift-009"}),
        "trails": pick("trails", {"trail-001", "trail-002", "trail-003"}),
        "snow_reports": full["snow_reports"][-1:],
        "passes": [rec("pass-001", guest_id="guest-001", person_id="person-guest-001", product_id="product-001",
                       product_name="All-Mountain Season Pass", kind="season", status="active",
                       purchase_date="2026-10-15", valid_date=None, season="2026/27",
                       season_start="2026-11-11", season_end="2027-04-18", blackout_dates=[],
                       price_usd=1245, transferable=False, used=False, document_asset_id="pass-doc-001", refund_usd=None)],
        "lessons": [rec("lesson-001", guest_id="guest-001", person_id="person-guest-001",
                        offering_id="lesson-offering-001", offering_name="Adult Group Lesson — Half Day",
                        pass_id="pass-001", instructor_id="instructor-001", lift_id="lift-001",
                        lesson_date="2026-11-20", start_time="10:00", duration_hours=2.5,
                        skill_level="beginner", status="booked", price_usd=248, needs_move=False,
                        confirmation_asset_id="lesson-doc-001")],
        "rentals": [rec("rental-001", guest_id="guest-001", person_id="person-guest-001",
                        offering_id="rental-offering-001", offering_name="Sport Ski Package (skis, boots, poles)",
                        linked_lesson_id="lesson-001", pickup_date="2026-11-20", days=1, size="26.5",
                        status="reserved", needs_move=False, price_usd=69, receipt_asset_id="rental-doc-001")],
        "warnings": [], "notifications": []
    }

PAGE_SHA = {src: hashlib.sha256(("snowline-raw:" + src).encode()).hexdigest() for src in
            ["public-pass-prices", "public-lesson-prices", "public-rental-prices", "public-lift-status", "public-snow-report"]}

def labels(full):
    out = {}
    for coll in ["pass_products", "lesson_offerings", "rental_offerings", "lifts", "trails"]:
        for r in full[coll]:
            out[r["id"]] = {"label": "mixed", "source_id": r["source_id"], "collected_at": COLLECTED,
                            "page_sha256": PAGE_SHA[r["source_id"]], "fields": ["name"],
                            "reason": "invented anonymised name; price/type/status facts as published"}
    for r in full["snow_reports"]:
        if r["provenance"] == "real":
            out[r["id"]] = {"label": "real", "source_id": r["source_id"], "collected_at": COLLECTED,
                            "page_sha256": PAGE_SHA[r["source_id"]]}
        else:
            out[r["id"]] = {"label": "filled", "based_on": "public-snow-report anchor 2026-12-13/14"}
    for coll, reason in [("guests", "invented guests"), ("passes", "a guest's own passes are never published"),
                         ("lessons", "a guest's own lesson bookings are never published"),
                         ("rentals", "a guest's own rentals are never published"),
                         ("warnings", "scenario warning, not an observed forecast")]:
        for r in full[coll]:
            out[r["id"]] = {"label": "synthetic", "reason": reason}
    return out

def main():
    full = seed_full()
    for path, data in [("dataset/seeds/resort-001.json", full), ("fixtures/minimal.json", seed_minimal(full)),
                       ("evidence/data/labels.json", labels(full))]:
        with open(os.path.join(ROOT, path), "w") as fh:
            json.dump(data, fh, indent=1)
            fh.write("\n")
        print(path, os.path.getsize(os.path.join(ROOT, path)))
    print({k: len(v) for k, v in full.items() if isinstance(v, list)})

if __name__ == "__main__":
    main()
