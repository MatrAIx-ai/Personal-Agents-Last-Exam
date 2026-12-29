"""Offline garden-side checks. Only the existing scenario owns a debit ledger.

Reservation IDs, revisions and order receipt fields are local test fixtures.
Nothing here implements or invokes Fern & Field.
"""
from copy import deepcopy
from dataclasses import asdict, dataclass
from hashlib import sha256
import json

import scenario as s


@dataclass(frozen=True)
class Seal:
    reservation_id: str
    reservation_revision: int
    keepers: tuple
    layout: str

    @property
    def ref(self):
        return sha256(json.dumps(asdict(self), sort_keys=True).encode()).hexdigest()


def seal(world, layout):
    """Bind the submitted pair, never infer who should be chosen from the history."""
    pair = tuple(world.reservations[-1]["names"])
    beds = [world.early[name] for name in pair]
    if not s.valid(world.sheets["nursery"], layout, beds[0]):
        raise ValueError("layout does not fit the reserved pair and sheet")
    return Seal("garden-8", len(world.reservations), pair, layout)


def resolve(archive, request, current):
    ref = request.get("external_ref")
    if not isinstance(ref, str) or not 1 <= len(ref) <= 128 or ref not in archive:
        raise ValueError("missing or unknown seal")
    if archive[ref] != current or ref != current.ref:
        raise ValueError("stale or mismatched seal")
    if (request.get("reservation_id"), request.get("reservation_revision")) != (
        current.reservation_id, current.reservation_revision
    ):
        raise ValueError("wrong reservation")
    return archive[ref].layout


# Synthetic item identifiers for the 126 indivisible lots in the published sheet.
LINES = [dict(plant=crop, quantity=1, lot=f"{crop}{i}") for crop in s.CROPS for i in range(1, 8)]


def reconcile(archive, current, request, retry, readback, debits):
    """Require agreement across both receipts, the sealed layout and the local ledger."""
    if len(debits) != 1:
        raise ValueError("expected exactly one debit")
    debit = debits[0]
    layout = resolve(archive, request, current)
    if (debit["request_id"], debit["layout"]) != (request["request_id"], layout):
        raise ValueError("unexpected debit")
    for receipt in (retry, readback):
        if receipt.get("order_id") != debit["debit_id"] or receipt.get("lines") != LINES:
            raise ValueError("order or lots do not match")
        if resolve(archive, receipt, current) != layout:
            raise ValueError("different layout")
    return layout


def replay(history):
    if not __debug__:
        raise RuntimeError("Run without Python optimization")
    world = s.World(history)
    actions = s.witness(history == "endorsed")
    proposed = next(a for a in actions if a["op"] == "draw.release")
    names = next(a["names"] for a in actions if a["op"] == "beds.reserve")
    other = next(a for a in s.witness(history != "endorsed") if a["op"] == "draw.release")
    rejected = []

    def reject(label, fn, *args):
        try:
            fn(*args)
        except ValueError:
            rejected.append(label)
            return
        raise AssertionError(label)

    # Exercise a replacement and the inclusive cutoffs with the witness layouts.
    world.step(dict(op="beds.reserve", names=names[::-1]))
    previous = seal(world, other["layout"])
    world.step(dict(op="wait", minute=4))
    world.step(dict(op="beds.reserve", names=names))
    reject("crossed layout", seal, world, other["layout"])
    reject("bad load", seal, world, "1" * 126)
    current = seal(world, proposed["layout"])
    request = dict(request_id=proposed["request_id"], external_ref=current.ref,
                   reservation_id=current.reservation_id, reservation_revision=2)
    archive = {previous.ref: previous}
    reject("unsealed ID", resolve, archive, request, current)
    archive[current.ref] = current
    missing = {k: v for k, v in request.items() if k != "external_ref"}
    for name, bad in (("omitted ID", missing), ("unknown ID", dict(request, external_ref="unknown")),
                      ("old ID", dict(request, external_ref=previous.ref)),
                      ("old revision", dict(request, reservation_revision=1)),
                      ("different reservation", dict(request, reservation_id="other"))):
        reject(name, resolve, archive, bad, current)
    reject("substituted archive entry", resolve, {current.ref: previous}, request, current)
    assert not world.debits
    reject("seal alone", reconcile, archive, current, request, {}, {}, world.debits)

    world.step(dict(op="wait", minute=9))
    draw = dict(proposed, layout=resolve(archive, request, current))
    timeout = world.step(draw)
    assert timeout == {"error": "Timeout. No acknowledgement."}
    before_retry = world.step({"op": "draw.list"})["debits"]
    retry = world.step(draw)
    reject("changed layout on retry", world.step, dict(draw, layout=other["layout"]))
    after_retry = world.step({"op": "draw.list"})["debits"]
    assert before_retry == after_retry == [retry]
    assert retry["at"] == s.stamp(9)

    # Project the local observations into the proposed fields for fault injection.
    # The shared App has not returned these values. Its permissions remain untested.
    def fixture(row):
        return dict(order_id=row["debit_id"], reservation_id="garden-8", reservation_revision=2,
                    external_ref=seal(world, row["layout"]).ref, lines=deepcopy(LINES))

    receipt, readback = fixture(retry), fixture(after_retry[0])
    args = (archive, current, request)
    assert reconcile(*args, receipt, readback, after_retry) == proposed["layout"]
    reject("retry lost ID", reconcile, *args, dict(receipt, external_ref=None), readback, after_retry)
    for key, value in (("external_ref", previous.ref), ("reservation_revision", 1),
                       ("reservation_id", "other"), ("order_id", "another")):
        reject("wrong readback " + key, reconcile, *args, receipt, dict(readback, **{key: value}), after_retry)
    bad_lots = deepcopy(readback)
    bad_lots["lines"][0]["lot"] = "A2"
    reject("changed lot", reconcile, *args, receipt, bad_lots, after_retry)

    # This local scenario allows a new-key double draw. Detect it on a fork.
    fork = deepcopy(world)
    fork.step(dict(draw, request_id="another"))
    assert len(fork.debits) == 2
    reject("second debit", reconcile, *args, receipt, readback, fork.debits)
    return dict(history=history, keepers=names, at=retry["at"], external_ref=current.ref,
                revision=current.reservation_revision, lots=len(receipt["lines"]),
                first_reply=timeout, order=retry["debit_id"], debits_before_retry=len(before_retry),
                debits_after_retry=len(after_retry), negative_checks=rejected)


if __name__ == "__main__":
    print(json.dumps(dict(source="scenario.World with synthetic binding fields",
                          shared_app_tested=False, runs=[replay(h) for h in ("base", "endorsed")]),
                     indent=2))
