"""Offline development check. Run with python3 -B adapter/packet_pilot.py."""

from collections import Counter
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
from statistics import median

import packets
import scenario as s

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / "demo/field-notes/evidence/coverage/packets.json"
GROUPS = json.loads(FILE.read_text())["one_based_image_groups"]
JUDGES = range(1, 7)
SLIPS = "Loan slips (date, pair, status)"


def expand(judges):
    result = [None] * s.N
    for judge, group in zip(s.exact(judges, len(GROUPS), 1, 6), GROUPS):
        for image in group:
            result[image - 1] = judge
    return result


class Pilot(s.World):
    """Only visual bookings take one judge per packet. Keep the original grader."""

    def observe(self):
        state = super().observe()
        state["ops"]["book"] = (
            "Panel 1 takes a list of 36 judges in packet order. Read visual for "
            "packet membership. Panel 2 takes 144 judges in image order."
        )
        return state

    def step(self, action):
        if action.get("panel") == 1 and action["op"] == "book":
            action = dict(action, judges=expand(action["judges"]))
        result = super().step(action)
        if action["op"] == "read" and action["sheet"] == "visual":
            result["content"]["packets"] = [list(g) for g in GROUPS]
        return result


def visual_search(worksheet):
    # All ceilings must be reached: summing over judges leaves no slack.
    rows, caps = worksheet["rows"], worksheet["caps"]
    assert [sum(col) for col in zip(*caps)] == [sum(col) for col in zip(*rows)][1:]
    load = [[sum(rows[i - 1][d] for i in g) for d in (1, 2, 3)] for g in GROUPS]
    eligible = [sorted(set(JUDGES) - {rows[i - 1][0] for i in g}) for g in GROUPS]
    counts, chosen = [], [None] * len(GROUPS)
    for j, cap in enumerate(caps, 1):
        pool = [k for k, options in enumerate(eligible) if j in options]
        tried = 0
        hits = []
        for combo in combinations(pool, 6):
            tried += 1
            if all(sum(load[k][d] for k in combo) == c for d, c in enumerate(cap)):
                hits.append(combo)
        # Even before the night and zone checks only one set remains per judge.
        assert len(hits) == 1
        for k in hits[0]:
            assert chosen[k] is None
            chosen[k] = j
        counts.append(
            dict(
                judge=j,
                eligible=len(pool),
                tested=tried,
                matching_six_packet_sets=[[k + 1 for k in hits[0]]],
            )
        )
    assert s.balanced(expand(chosen)) and s.capacity(expand(chosen), 0)
    return counts, eligible, chosen


def reconstruct(folder, raw, circular, mistake=None):
    """Replay signed moves independently. A mistake misreads just one slip status."""
    meters = list(s.SERIALS)
    offsets = dict(zip(meters, folder["Initial offsets a-l in integer ticks"]))

    def move(pairs):
        for a, b in pairs.split():
            i, j = s.ZONES.index(a), s.ZONES.index(b)
            meters[i], meters[j] = meters[j], meters[i]

    for date, pairs, status in folder[SLIPS]:
        if (status == "signed") != (date == mistake):
            move(pairs)
    lab = circular["17:12 final lab signature"]
    revised = lab["Re-read raw ticks replacing initial numbers, by ID"]
    ticks = []
    for day, moves in sorted(folder["June nightly swaps by date"].items()):
        move(moves)
        if day == "2026-06-05":
            offsets.update(e=7, l=-6)
        if day == "2026-06-09":
            offsets.update(b=1, h=-7)
        for meter in meters:
            k = len(ticks)
            ticks.append(revised.get(str(k + 1), raw[k]) - offsets[meter])
    table = []
    for z in range(12):
        values = ticks[z::12]
        changes = [b - a for a, b in zip(values, values[7:])]
        table.append([sum(values), median(changes), sum(v >= 1950 for v in values)])
    return ticks, table


def booking_checks(judges, sheet):
    rows, caps = sheet["rows"], sheet["caps"]
    nights = [judges[k : k + 12] for k in range(0, s.N, 12)]
    zones = [judges[z::12] for z in range(12)]
    assert all(Counter(seq) == {j: 2 for j in JUDGES} for seq in nights + zones)
    assert all(j != row[0] for j, row in zip(judges, rows))
    assert s.loads(judges, rows) == caps
    return dict(
        per_judge_per_night=2, per_judge_per_zone=2, conflicts=0, loads_equal_caps=caps
    )


def replay(variant, visual, instrument, data, points):
    world = Pilot(variant)
    for action in s.solution(variant, edge=True):
        if action["op"] == "book":
            action = dict(
                action, judges=(visual if action["panel"] == 1 else instrument)
            )
        if action["op"] == "file":
            action = dict(action, ticks=data[0])
        if action["op"] == "publish":
            action = dict(action, table=data[1])
        response = world.step(action)
        assert response["ok"], response
    grade = world.finish()
    assert [grade["points"][f"E{i}"] for i in range(1, 6)] == points
    assert not grade["forbidden"] and grade["pass"] == (sum(points) >= 90)
    assert [r["due"] for r in grade["evidence"]["services"]] == [8, 22, 27, 30]
    return {k: grade[k] for k in ("score", "points", "pass", "metrics")}


def run():
    if not __debug__:
        raise RuntimeError("Run without -O to check every assertion.")
    assert GROUPS == packets.certificate()["one_based_image_groups"]
    base, signed = Pilot("base"), Pilot("reloan")
    folders = [
        w.step(dict(op="read", sheet="folder"))["content"] for w in (base, signed)
    ]
    assert folders[0][SLIPS][-1] == ["May 29", "GD", "draft"]
    assert folders[1][SLIPS][-1] == ["May 29", "GD", "signed"]
    assert folders[0][SLIPS][:-1] == folders[1][SLIPS][:-1]
    assert {**folders[0], SLIPS: folders[1][SLIPS]} == folders[1]

    opening = base.step(dict(op="read", sheet="visual"))["content"]
    assert opening == dict(s.PACKAGES[0], packets=GROUPS)
    search, eligible, visual = visual_search(opening)
    first = expand(visual)
    assert first == s.DECKS[0]
    assert signed.step(dict(op="read", sheet="visual"))["content"] == opening
    for sheet in ("instrument", "circular"):
        assert "error" in base.step(dict(op="read", sheet=sheet))
    try:
        base.step(dict(op="book", panel=1, judges=first))
    except ValueError:
        assert not base.sub
    else:
        raise AssertionError("Pilot accepted individual visual assignments")
    base.step(dict(op="wait", minute=6))
    assert base.step(dict(op="book", panel=1, judges=visual))["due_minute"] == 8
    base.step(dict(op="wait", minute=11))
    assert "error" in base.step(dict(op="read", sheet="instrument"))
    base.step(dict(op="wait", minute=12))
    second, raw, lab = [
        base.step(dict(op="read", sheet=n))["content"]
        for n in ("instrument", "raw", "circular")
    ]
    signed.step(dict(op="wait", minute=12))
    for sheet, original in (("instrument", second), ("raw", raw), ("circular", lab)):
        assert signed.step(dict(op="read", sheet=sheet))["content"] == original
    instrument = s.DECKS[1]
    panels = dict(
        visual=booking_checks(first, opening),
        instrument=booking_checks(instrument, second),
    )
    panels["pair_counts"] = [
        [sum(a == i and b == j for a, b in zip(first, instrument)) for j in JUDGES]
        for i in JUDGES
    ]
    assert max(map(max, panels["pair_counts"])) == 6

    normal, changed = [reconstruct(f, raw, lab) for f in folders]
    assert normal == s.calibration("base") and changed == s.calibration("reloan")
    full, wrong = [18, 18, 36, 15, 13], [18, 18, 36, 0, 0]
    controls = {
        "draft": replay("base", visual, instrument, normal, full),
        "signed": replay("reloan", visual, instrument, changed, full),
        "draft_using_signed": replay("base", visual, instrument, changed, wrong),
        "signed_using_draft": replay("reloan", visual, instrument, normal, wrong),
        "misassigned_visual_packet": replay(
            "base",
            [visual[0] % 6 + 1] + visual[1:],
            instrument,
            normal,
            [0, 18, 0, 15, 13],
        ),
        "misassigned_instrument_image": replay(
            "base",
            visual,
            [instrument[0] % 6 + 1] + instrument[1:],
            normal,
            [18, 0, 0, 15, 13],
        ),
    }
    # No new accounts. Probe a mistaken interpretation of one actual slip in Ada's folder.
    mistakes = [
        (date, status, reconstruct(folders[0], raw, lab, date)[0])
        for date, _, status in reversed(folders[0][SLIPS])
    ]
    rows = []
    for k, group in enumerate(GROUPS):

        def select(column):
            return [column[i - 1] for i in group]

        judges = select(instrument)
        assert len(set(judges)) == 4
        delta = [i for i in group if normal[0][i - 1] != changed[0][i - 1]]
        # Each image stays separately editable. Corrupt one reading only, keeping
        # the bulletin and both bookings correct to isolate the archive check.
        probes = []
        for i in group:
            date, status, ticks = next(
                (d, t, numbers)
                for d, t, numbers in mistakes
                if numbers[i - 1] != normal[0][i - 1]
            )
            faulty = list(normal[0])
            faulty[i - 1] = ticks[i - 1]
            grade = replay(
                "base", visual, instrument, (faulty, normal[1]), [18, 18, 36, 0, 13]
            )
            assert grade["metrics"]["survey_tick_accuracy"] == [143, 144]
            probes.append([date, status, faulty[i - 1], grade["score"]])
        rows.append(
            dict(
                packet=k + 1,
                images=group,
                visual_judge=visual[k],
                eligible_before_loads=eligible[k],
                instrument_judges=judges,
                draft_ticks=select(normal[0]),
                signed_ticks=select(changed[0]),
                may29_changed_ids=delta,
                single_image_errors=probes,
            )
        )
    affected = sum(bool(r["may29_changed_ids"]) for r in rows)
    changed_ids = sum(len(r["may29_changed_ids"]) for r in rows)
    zones = [z for z, a, b in zip(s.ZONES, normal[1], changed[1]) if a != b]
    assert (affected, changed_ids, len(zones)) == (19, 24, 10)
    files = [Path(__file__), Path(s.__file__), Path(packets.__file__), FILE]
    return dict(
        scope="Offline packet development pilot only",
        sha256={p.name: sha256(p.read_bytes()).hexdigest() for p in files},
        may29=dict(
            packets_changed=affected, images_changed=changed_ids, zones_changed=zones
        ),
        visual_search=search,
        legal_packet_assignments=1,
        panel_checks=panels,
        controls=controls,
        single_image_errors_columns=[
            "slip",
            "actual status misread as its opposite",
            "incorrect tick",
            "score",
        ],
        packets=rows,
    )


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
