"""Offline integration checks using PALE-Infra, Core, PaleAir, Messaging and Mail.

From the LifePack directory with PALE-Infra's Python environment, export
INFRA (the checkout with .upstream/runtime) and PALEAIR_REPO (the #69 checkout).
The comparison needs no existing overlay and never writes either checkout.

    python adapter/airline_check.py --compare-default | diff -u demo/sydney-flight-trs/airline-default.json -
"""
import argparse
from base64 import b64decode
from contextlib import contextmanager
from hashlib import sha256
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from pale_runner.world import World

from airline import (CORE, PALEAIR, FRIDAY, OLD, SATURDAY, TRIP, OFFER,
                     airline_events, airline_seed, deliver, publisher)

START = "2026-10-12T09:00:00+11:00"
THURSDAY = "2026-10-15T09:30:00+11:00"
EXPIRY = "2026-10-16T18:00:00+11:00"


def mailbox():
    # Keep the router test separate from the history count. Use the same identity.
    return {
        "data": {"account_id": "mail-yue", "owner_person_id": "person-yue",
                 "address": "yue@home.example", "messages": []},
        "binding": {"people": [{"person_id": "person-yue", "name": "Lin Yue"}],
                    "accounts": [{"app_id": "mail", "account_id": "mail-yue",
                                  "owner_person_id": "person-yue"}], "objects": {}},
        "policies": {pr: {"allow": ["mail.get", "mail.search", "mail.attachment.get"],
                           "constraints": {}} for pr in ("sandbox", "scenario")},
    }


def read(world, tool, **args):
    result = world.agent_call(tool, args)
    assert result["status"] == "ok", result
    return result


def write(world, name, req, expect="committed", *, version=None, **args):
    before = world.snapshot("paleair")
    params = dict(args, request_id=req, expected_version=version or before["version"])
    result = world.agent_call("paleair." + name, params)
    assert result["status"] == expect, result
    if expect != "committed":
        after = world.snapshot("paleair")
        assert not result["applied"] and after["version"] == before["version"]
        assert after["snapshot"]["data"] == before["snapshot"]["data"]
    return result


def apply(world, index):
    item = airline_events()[index]
    world.apply_event(item.pop("app"), item)


@contextmanager
def flight():
    with TemporaryDirectory() as state:
        world = World(os.environ["PALE_RUNTIME"], "syd-integration", state)
        try:
            world.start(["paleair", "mail"])
            world.load("paleair", airline_seed(), START)
            world.load("mail", mailbox(), START)
            world.start_messaging([publisher()])
            world.open_agent()
            original = read(world, "paleair.trips.get", trip_id=TRIP)["trip"]
            assert original["paid_cents"] == 62000 and not original["offers"]
            assert original["slices"][0]["segments"][0]["listing_id"] == OLD
            assert original["travelers"][0]["checked_bags"] == 1
            assert deliver(world) == []
            apply(world, 0)
            (invitation,) = deliver(world)
            message = read(world, "mail.get", id=invitation["event_id"])["message"]
            assert SATURDAY in message["body"] and "only" in message["body"]
            assert message["received_at"] == airline_events()[0]["at"]
            (offer,) = read(world, "paleair.offers.list", trip_id=TRIP)["offers"]
            assert offer["offer_id"] == OFFER and offer["listed_only"]
            assert offer["alternatives"] == [SATURDAY] and offer["expires_at"] == EXPIRY
            world.advance_all(THURSDAY, "s6")
            yield world
        finally:
            world.close()


def preview(world, req, cents):
    q = write(world, "changes.preview", req, trip_id=TRIP, slice_index=0, listing_ids=[FRIDAY])["preview"]
    assert q["per_traveler"]["change_fee_cents"] == 12000
    assert q["per_traveler"]["fare_difference_cents"] == cents - 12000
    assert q["total_due_cents"] == cents
    return q["preview_id"]


def order(world, listing, amounts):
    details = read(world, "paleair.trips.get", trip_id=TRIP)["trip"]
    assert details["paid_cents"] == sum(amounts)
    assert details["travelers"][0]["checked_bags"] == 1
    (current,) = details["slices"][0]["segments"]
    assert current["listing_id"] == listing
    assert current["departs_at"] == listing[-10:] + "T14:30:00+11:00"
    assert current["arrives_at"] == listing[-10:] + "T22:00:00+08:00"
    (trip,) = world.snapshot("paleair")["snapshot"]["data"]["trips"]
    assert [s["listing_id"] for s in trip["segments"] if s["status"] == "replaced"] == [OLD]
    assert [s["listing_id"] for s in trip["segments"] if s["status"] == "active"] == [listing]
    assert [c["amount_cents"] for c in trip["charges"]] == amounts
    assert not trip["refunds"]


def delivery(world, paid):
    # Lose the sender's acknowledgment after the receiver committed. Publishing
    # the same CloudEvent must recover the original receipt without a new email.
    sent = []
    publish = world.publish

    def acknowledge_late(*args):
        sent.append(publish(*args))
        raise TimeoutError("simulated lost acknowledgment")

    with patch.object(world, "publish", acknowledge_late):
        try:
            deliver(world)
        except TimeoutError:
            pass
    (retry,) = deliver(world)
    assert retry["event_id"] == sent[0]["event_id"] and deliver(world) == []
    assert retry["target"] == {"app_id": "mail", "account_id": "mail-yue"}
    assert len(world.snapshot("mail")["snapshot"]["data"]["messages"]) == 2
    msg = read(world, "mail.get", id=retry["event_id"])["message"]
    assert "SY6YUE" in msg["subject"] and msg["received_at"] == world.clock("paleair")
    attachments = {}
    for asset in msg["attachments"]:
        file = read(world, "mail.attachment.get", id=msg["id"], asset_id=asset)["file"]
        raw = b64decode(file["base64"])
        assert sha256(raw).hexdigest() == file["sha256"]
        attachments[file["mime_type"]] = file["sha256"]
    assert len(attachments) == (2 if paid else 1)
    assert "text/calendar" in attachments
    if paid:
        receipt = read(world, "paleair.receipts.get", trip_id=TRIP, receipt_id="SY6YUE-R2")
        assert receipt["file"]["sha256"] == attachments["application/pdf"]
        assert receipt["receipt"]["total_cents"] == 18000
    else:
        assert "at no charge" in msg["body"]
    return {"mail_id": msg["id"], "received_at": msg["received_at"], "sha256": attachments}


def check():
    if not __debug__:
        raise RuntimeError("Checks require normal Python mode")
    with flight() as world:
        write(world, "offers.accept", "wrong-day", "not_eligible", offer_id=OFFER, listing_id=FRIDAY)
        cancel = write(world, "cancel.preview", "cancel", trip_id=TRIP)["preview"]
        assert cancel["refund_cents"] == cancel["travel_credit_cents"] == 0
        quote = preview(world, "friday", 18000)
        version = world.snapshot("paleair")["version"]
        changed = write(world, "changes.confirm", "paid", preview_id=quote)
        assert changed["charged_cents"] == 18000 and changed["receipt_id"] == "SY6YUE-R2"
        again = write(world, "changes.confirm", "paid", version=version, preview_id=quote)
        assert again["duplicate"] and again["receipt_id"] == changed["receipt_id"]
        write(world, "changes.confirm", "paid", "idempotency_conflict", preview_id=quote)
        write(world, "changes.confirm", "another", "preview_consumed", preview_id=quote)
        order(world, FRIDAY, [62000, 18000])
        friday = delivery(world, paid=True)
        world.reset_all()
        assert world.clock("paleair") == START
        assert world.snapshot("paleair")["snapshot"]["data"] == airline_seed()["data"]
        assert world.snapshot("mail")["snapshot"]["data"] == mailbox()["data"]
    with flight() as world:
        wait = preview(world, "before", 18000)
        apply(world, 1)
        assert world.clock("paleair") == "2026-10-15T12:00:00+11:00"
        write(world, "changes.confirm", "stale", "preview_stale", preview_id=wait)
        new = preview(world, "after", 30000)
        write(world, "changes.confirm", "later", preview_id=new)
        order(world, FRIDAY, [62000, 30000])
        assert len(deliver(world)) == 1
    with flight() as world:
        version = world.snapshot("paleair")["version"]
        changed = write(world, "offers.accept", "sat", offer_id=OFFER, listing_id=SATURDAY)
        assert changed["offer"]["status"] == "accepted"
        again = write(world, "offers.accept", "sat", version=version, offer_id=OFFER, listing_id=SATURDAY)
        assert again["duplicate"]
        order(world, SATURDAY, [62000])
        saturday = delivery(world, paid=False)
    with flight() as world:
        apply(world, 1)
        world.advance_all(EXPIRY, "expiration")
        write(world, "offers.accept", "late", "offer_expired", offer_id=OFFER, listing_id=SATURDAY)

    return {"core": CORE, "upstream_paleair": PALEAIR,
            "friday_waiver": "not_eligible", "paid_cents": [18000, 30000],
            "noon_previous_preview": "preview_stale", "saturday_waiver_cents": 0,
            "at_expiry": "offer_expired", "retries": "one change and one Mail delivery per transaction",
            "friday": friday, "saturday": saturday, "reset": "original order, clock and mailbox"}


def observe_waiver(*, listed_only):
    """Submit the identical Friday request on a fresh copy of Yue's booking."""
    with TemporaryDirectory() as state:
        world = World(os.environ["PALE_RUNTIME"], "sydney-waiver", state)
        try:
            world.start(["paleair"])
            world.load("paleair", airline_seed(), START)
            world.open_agent()
            event = airline_events()[0]
            if not listed_only:
                event["payload"].pop("listed_only")
            world.apply_event(event.pop("app"), event)
            world.advance_all(THURSDAY, "quote")
            offer, = read(world, "paleair.offers.list", trip_id=TRIP)["offers"]
            assert offer["alternatives"] == [SATURDAY]
            assert offer.get("listed_only", False) is listed_only
            quote = write(world, "changes.preview", "paid-quote", trip_id=TRIP, slice_index=0,
                          listing_ids=[FRIDAY])["preview"]["total_due_cents"]
            assert quote == 18000
            status = "not_eligible" if listed_only else "committed"
            result = write(world, "offers.accept", "waiver", status, offer_id=OFFER, listing_id=FRIDAY)
            trip, = world.snapshot("paleair")["snapshot"]["data"]["trips"]
            active, = [s["listing_id"] for s in trip["segments"] if s["status"] == "active"]
            charges = [c["amount_cents"] for c in trip["charges"]]
            assert charges == [62000] and active == (OLD if listed_only else FRIDAY)
            return {"invitation_event": "applied", "alternatives": offer["alternatives"],
                    "friday_preview_cents": quote, "friday_waiver": result["status"],
                    "active_listing": active, "charge_history_cents": charges}
        finally:
            world.close()


def compare_default():
    """Compare the two offer policies on identical unmodified upstream checkouts."""
    if not __debug__:
        raise RuntimeError("Checks require normal Python mode")
    from airline import APP
    from prepare_harbor import archive

    report = {"core": CORE, "upstream_paleair": PALEAIR,
              "original": OLD, "requested": FRIDAY}
    with TemporaryDirectory() as target, patch.dict(os.environ, PALE_RUNTIME=target):
        root = Path(target)
        archive(Path(os.environ["INFRA"]) / ".upstream/runtime", CORE,
                ["apps", "examples", "runtime", "apps.registry.json", "package.json", "LICENSE"], root)
        archive(os.environ["PALEAIR_REPO"], PALEAIR, [APP], root)
        registry = root / "apps.registry.json"
        data = json.loads(registry.read_text())
        data["apps"].append({"app_id": "paleair", "version": "1.0.0", "path": APP.as_posix()})
        registry.write_text(json.dumps(data, indent=2) + "\n")
        report["omitted"] = observe_waiver(listed_only=False)
        report["listed_only_true"] = observe_waiver(listed_only=True)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare-default", action="store_true", help="Compare the default and listed-only upstream #69 offers")
    print(json.dumps(compare_default() if parser.parse_args().compare_default else check(), indent=2))
