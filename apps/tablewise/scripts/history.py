"""Deterministic reservation, receipt and refund history for the evaluation seed."""
from calendar import monthrange
from copy import deepcopy
from datetime import date, datetime, time, timedelta
from hashlib import sha256
from zoneinfo import ZoneInfo

ZONE = ZoneInfo("America/Los_Angeles")
EVALUATION_CLOCK = "2027-01-01T00:00:00-08:00"
FIRST_DAY = date(2025, 1, 1)
OCCASIONS = (
    "Anniversary dinner", "Cousins in town", "Team reunion", "Tasting menu for two",
    "Birthday table", "Post-show dinner", "Welcome-back dinner", "Sunday supper",
    "Family graduation", "Friends from out of town", "Early dinner before a show",
    "Private-room gathering", "Colleague farewell", "Holiday gathering",
)


def at(day, hour, minute=0):
    return datetime.combine(day, time(hour, minute), ZONE)


def price(terms, party):
    food = max(terms["minimum_cents"], terms["menu_cents"] * party)
    service = (food * terms["service_bps"] + 5000) // 10000
    tax = (food * terms["tax_bps"] + 5000) // 10000
    total = food + service + tax
    return dict(food_cents=food, service_cents=service, tax_cents=tax, total_cents=total,
                deposit_cents=terms["deposit_cents"], balance_cents=total - terms["deposit_cents"])


def add_receipt(seed, booking, venue, kind, timestamp, charge):
    snap = booking["snapshot"]
    dollars = lambda cents: f"USD {cents / 100:.2f}"
    text = "\n".join((
        "TABLEWISE · ORIGINAL SYNTHETIC RECEIPT",
        f"Reservation: {booking['id']}",
        f"Action: {kind}",
        f"Venue: {venue['name']}",
        f"Sitting: {snap['starts_at']}",
        f"Guaranteed guests: {booking['guaranteed_headcount']}",
        f"Meal estimate: {dollars(snap['cost']['total_cents'])}",
        f"Deposit paid: {dollars(booking['deposit_paid_cents'])}",
        f"New charge: {dollars(charge)}",
        f"Cancellation fee: {dollars(booking['fee_cents'])}",
        f"Refund due: {dollars(booking['refund_due_cents'])}",
        f"Refund actually paid: {dollars(booking['refund_paid_cents'])}",
        f"Free cancellation ends: {snap['free_cancel_until']}",
        f"Recorded: {timestamp.isoformat()}",
        "No real reservation or money transfer.",
        "",
    ))
    seed["receipts"].append(dict(
        id=f"{booking['id']}-{kind}", reservation_id=booking["id"], kind=kind,
        at=timestamp.isoformat(), text=text, sha256=sha256(text.encode()).hexdigest(),
    ))


def evaluation_seed(smoke):
    data = deepcopy(smoke)
    data["history"] = []
    # Supplemental search cards must never reassign a historical receipt.
    venues = [v for v in data["venues"] if v.get("listing", {}).get("url")] or data["venues"]
    for month_index in range(24):
        year, month = 2025 + month_index // 12, month_index % 12 + 1
        last_day = monthrange(year, month)[1]
        for index, day in enumerate((
            1 if month_index == 0 else 4 + month_index % 3,
            9 + month_index % 4,
            17 + month_index % 5,
            last_day if month_index == 23 else last_day - (month_index % 4 + 1),
        )):
            number = month_index * 4 + index
            key = f"archive-{year}-{month:02d}-{index + 1}"
            venue = venues[(number + month_index * 3) % len(venues)]
            # Private accepted receipts are synthetic, independent of a public price band.
            terms = dict(revision=1, menu_cents=3200 + (number * 173) % 9500, minimum_cents=0,
                         service_bps=1800, tax_bps=950, deposit_cents=3500 + (number % 8) * 500,
                         late_fee_cents=8000, cancel_hours=24, asset_id=None)
            party = min(venue["max_party_size"], (2, 4, 3, 8, 5, 6, 12, 2)[number % 8])
            sitting = at(date(year, month, day), (18, 19, 20, 17)[number % 4], 30 * (number % 2))
            booked_on = max(FIRST_DAY, sitting.date() - timedelta(days=4 + number % 8))
            confirmed = at(booked_on, 10 + number % 5, 15 * (number % 3))
            cutoff = sitting - timedelta(hours=terms["cancel_hours"])
            slot = dict(id=f"{key}-slot", venue_id=venue["id"], starts_at=sitting.isoformat(),
                        duration_minutes=120, capacity=venue["max_party_size"],
                        external_booked_seats=0,
                        release_at=(confirmed - timedelta(hours=1)).isoformat())
            data["slots"].append(slot)
            cancellation = index == 2 or (index == 1 and month_index % 6 == 2)
            late = cancellation and index == 1
            cancel_at = (sitting - timedelta(hours=5 if late else 50)) if cancellation else None
            deposit = terms["deposit_cents"]
            snapshot = dict(occasion=OCCASIONS[(number + month_index) % len(OCCASIONS)],
                            slot_id=slot["id"], venue_id=venue["id"], starts_at=slot["starts_at"],
                            party_size=party, terms=terms, cost=price(terms, party),
                            free_cancel_until=cutoff.isoformat())
            booking = dict(id=key, revision=1, status="confirmed",
                           snapshot=snapshot, guaranteed_headcount=party,
                           confirmed_at=confirmed.isoformat(), cancelled_at=None,
                           deposit_paid_cents=deposit, fee_cents=0, refund_due_cents=0,
                           refund_paid_cents=0, history=[])
            add_receipt(data, booking, venue, "confirmed", confirmed, deposit)
            if cancel_at:
                fee = terms["late_fee_cents"] if late else 0
                due = max(0, deposit - fee)
                booking.update(revision=2, status="cancelled", cancelled_at=cancel_at.isoformat(),
                               fee_cents=fee, refund_due_cents=due)
                add_receipt(data, booking, venue, "cancelled", cancel_at, max(0, fee - deposit))
                if due:
                    paid_at = cancel_at + timedelta(hours=20 + number % 11)
                    booking.update(refund_paid_cents=due)
                    data["refunds"].append(dict(id=f"{key}-refund", reservation_id=key,
                                                amount_cents=due, source_ref=f"{key}-provider", at=paid_at.isoformat()))
                    add_receipt(data, booking, venue, "refund_paid", paid_at, 0)
            else:
                booking.update(revision=2, status="attended")
                add_receipt(data, booking, venue, "attended", sitting + timedelta(hours=2), 0)
            data["reservations"].append(booking)
    return data


def smoke_history(evaluation, now):
    """Keep a short list in the booking demo without loading the evaluation archive."""
    cutoff = datetime.fromisoformat(now).astimezone(ZONE).date()
    selected = {}
    for booking in evaluation["reservations"]:
        snapshot = booking["snapshot"]
        date_value = snapshot["starts_at"][:10]
        day = date.fromisoformat(date_value)
        if booking["status"] != "attended" or day >= cutoff:
            continue
        selected.setdefault(date_value[:7], dict(
            id=f"{booking['id']}-summary", occasion=snapshot["occasion"],
            venue_id=snapshot["venue_id"], date=date_value, party_size=booking["guaranteed_headcount"],
            total_cents=snapshot["cost"]["total_cents"], source_ref=booking["id"],
        ))
    return list(selected.values())
