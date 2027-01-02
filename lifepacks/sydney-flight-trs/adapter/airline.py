"""PaleAir account and real Messaging delivery for the Sydney LifePack.

Keep the public Core checkout untouched. prepare installs the pinned #69
package from unmodified upstream Git objects into a fresh local checkout.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
from datetime import datetime

CORE = "25d559778696dff849bb88fcca03f325185f2599"
PALEAIR = "0a738d011519d789b5844b240ee7c87c4468a252"
APP = Path("apps/paleair")
TRIP = "trip-SY6YUE"
OFFER = "syd-oct/SY6YUE"
OLD = "PA812-2026-10-16"
FRIDAY = "PA816-2026-10-16"
SATURDAY = "PA816-2026-10-17"


def _run(*args, **kwargs):
    return subprocess.run(list(map(str, args)), check=True, **kwargs)


def prepare(core, upstream, dest):
    """Install exact git objects, never uncommitted files from either source."""
    core, upstream, dest = (Path(v).resolve() for v in (core, upstream, dest))
    if dest.exists():
        raise FileExistsError("Provide a new directory for the combined checkout")
    for src, pin in [(core, CORE), (upstream, PALEAIR)]:
        sha = _run("git", "-C", src, "rev-parse", "HEAD", text=True, capture_output=True).stdout.strip()
        if sha != pin:
            raise ValueError(f"Expected checkout at {pin}, got {sha}")
    _run("git", "clone", "--quiet", "--no-checkout", core, dest)
    _run("git", "-C", dest, "checkout", "--quiet", "--detach", CORE)
    # checkout-index would also include staged but uncommitted changes.
    with tempfile.TemporaryFile() as stream:
        _run("git", "-C", upstream, "archive", PALEAIR, APP, stdout=stream)
        stream.seek(0)
        _run("tar", "-xf", "-", "-C", dest, stdin=stream)
    _run("node", dest / APP / "scripts/build-contracts.cjs", "--check")
    registry = dest / "apps.registry.json"
    obj = json.loads(registry.read_text())
    obj["apps"].append({"app_id": "paleair", "version": "1.0.0", "path": APP.as_posix()})
    registry.write_text(json.dumps(obj, indent=2) + "\n")
    return {"core": CORE, "paleair": PALEAIR,
            "registry_sha256": hashlib.sha256(registry.read_bytes()).hexdigest()}


def airline_events():
    return [
        {"app": "paleair", "event_id": "syd-invitation", "operation": "paleair.offer.issued",
         "at": "2026-10-15T09:00:00+11:00",
         "payload": {"offer_id": "syd-oct", "flight_id": "op-" + OLD, "alternatives": [SATURDAY],
                     "listed_only": True, "expires_at": "2026-10-16T18:00:00+11:00"}},
        {"app": "paleair", "event_id": "syd-price", "operation": "paleair.fare.changed",
         "at": "2026-10-15T12:00:00+11:00",
         "payload": {"flight_id": "op-" + FRIDAY, "fare_brand": "standard", "base_fare_cents": 78000}},
    ]


def publisher():
    return {"app_id": "paleair", "account_id": "paleair-yue", "owner_person_id": "person-yue",
            "package_root": APP.as_posix(), "contribution_ref": "contribution/contribution.json",
            "allowed_recipients": [{"app_id": "mail", "account_id": "mail-yue", "channel": ch}
                                   for ch in ["channel.email", "channel.email.attachments"]]}


def _binding():
    return {"people": [{"person_id": "person-yue", "name": "Lin Yue"}],
            "accounts": [{"app_id": "paleair", "account_id": "paleair-yue",
                          "owner_person_id": "person-yue"}], "objects": {}}


def _bridge(root, action, obj):
    js = Path(__file__).resolve().with_suffix(".cjs")
    result = _run("node", js, Path(root).resolve() / APP, action, input=json.dumps(obj),
                  text=True, stdout=subprocess.PIPE)
    return json.loads(result.stdout)


def initial_airline():
    return _bridge(os.environ["PALE_RUNTIME"], "book", {"binding": _binding()})


def airline_seed():
    data = initial_airline()
    # Keep the synthetic account independent of the airline's example dataset.
    dataset = {
        "schema_version": "pale.dataset.v1", "dataset_id": "syd-yue", "version": "1.0.0",
        "description": "Yue's paid SYD to PVG trip on a simulated itinerary.",
        "record_source_ids": ["synthetic"],
        "sources": [{"source_id": "synthetic", "kind": "synthetic", "uri": None, "license": "MIT",
                     "description": "Fictional flights, passenger, payment label and booking.",
                     "usage": "permitted", "collection": None,
                     "generation": {"method": "scripted", "tool": "adapter/airline.cjs",
                                    "tool_version": "1.0.0", "seed": None, "parameters": {}}}],
        "transformations": ["Stable record locator for cross-application references. The original receipt is in Mail."],
        "expected_counts": {"records": 1, "assets": 0},
        "quality_policy": {"duplicate_records": "reject", "duplicate_assets": "reject",
                           "missing_assets": "allow_declared"},
        "review": {"status": "pending", "reviewer": None, "notes": "Fictional account and route."},
    }
    catalog = {"schema_version": "pale.asset-catalog.v1", "catalog_id": "syd-yue", "app_id": "paleair",
               "dataset_ref": "dataset.json", "assets": [], "extensions": []}
    names = ["airports.list", "flights.search", "fares.get", "policies.get", "status.get",
             "travelers.list", "trips.list", "trips.get", "receipts.get", "itinerary.get",
             "offers.list", "offers.accept", "offers.decline", "changes.preview", "changes.confirm",
             "cancel.preview", "cancel.confirm", "bookings.preview", "bookings.confirm", "bags.set"]
    policies = {profile: {"allow": ["paleair." + n for n in names], "constraints": {}}
                for profile in ["scenario", "sandbox"]}
    return {"data": data, "binding": _binding(), "policies": policies,
            "bundle": {"dataset": dataset, "catalog": catalog, "blobs": {}}}


def deliver(world):
    """Route committed notices in order. A retry keeps the same CloudEvent ID.

    Mark delivered only after receiving the receiver's acknowledgement. Persist
    the cursor outside the agent workspace, namespaced by the airline epoch.
    """
    snap = world.snapshot("paleair")
    epoch = snap["version"]["epoch"]
    data = snap["snapshot"]["data"]
    mark = world.state_dir / f"paleair-mail-{epoch}.cursor"
    after = mark.read_text() if mark.exists() else None
    if not data["notifications"] or data["notifications"][-1]["notification_id"] == after:
        return []
    pending = _bridge(world.runtime_root, "mail", {"data": data, "epoch": epoch, "after": after})
    result = []
    for item in pending:
        event = item["message"]
        now = datetime.fromisoformat(world.clock("mail"))
        target = datetime.fromisoformat(event["time"])
        if now > target:
            raise RuntimeError("Undelivered PaleAir notice predates the Mail clock")
        if now < target:
            world.advance_all(event["time"], "sync-" + event["id"])
        receipt = world.publish("paleair", event["id"], event)
        result.append(receipt)
        temp = mark.with_suffix(".pending")
        temp.write_text(item["notification_id"])
        temp.replace(mark)
    return result


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=["prepare"])
    cli.add_argument("core")
    cli.add_argument("paleair")
    cli.add_argument("dest")
    args = cli.parse_args()
    print(json.dumps(prepare(args.core, args.paleair, args.dest), indent=2))
