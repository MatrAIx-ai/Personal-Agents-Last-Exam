"""Independent exhaustive cross-check of the January 15 minimum for the published fixtures."""
from collections import Counter
from itertools import product
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "solution"))
from reference import promise_for, roster_for
from engine import (
    CAPS,
    EXPOSED,
    FOLLOW_PID,
    FOLLOW_RA,
    PIDS,
    RAS,
    SPECIAL,
    advance,
    inspect_plan,
    local,
    minimum_changes,
    valid_completions,
    pair_map,
)


def complete_repairs(first):
    """Enumerate S2 interview slots and eligible coder combinations, without the optimizer.

    The initial packet estimates leave three days per coder. Only P04 must use day
    three, so any assignment of at most three packets per RA has a block matching.
    The ordinary two-hour blocks and specialized three-hour blocks fit their coders.
    """
    bases = pair_map(first["rows"], "baseline")
    choices = []
    for p in PIDS:
        base_ra, baseline = bases[p]
        available = FOLLOW_PID[p] | ({local(20, 11)} if p == "P03" else set())
        options = []
        for ra in RAS:
            for start in available & FOLLOW_RA[ra]:
                if not 6 <= (start.date() - baseline.date()).days <= 8:
                    continue
                if ra == "Priya" and start == local(19, 10):
                    continue
                if p in ("P01", "P02") and ra != base_ra:
                    continue
                if p in SPECIAL and not (ra == "Priya" or (ra == "Elena" and start.day == 21)):
                    continue
                options.append((ra, start))
        choices.append(options)
    valid = []
    for repair in product(*choices):
        if len(set(repair)) != len(PIDS):
            continue
        interviewers = [ra for ra, _ in repair]
        if any(count > 3 for count in Counter(interviewers).values()):
            continue
        coders, used = [], Counter()
        for p, ra in zip(PIDS, interviewers):
            used[ra] += 1 + (p in SPECIAL)
            coders.append(
                [
                    r
                    for r in RAS
                    if r not in (ra, bases[p][0])
                    and (p, r) not in EXPOSED
                    and (p not in SPECIAL or r in ("Priya", "Sam"))
                ]
            )
        for assignment in product(*coders):
            total = used.copy()
            for p, r in zip(PIDS, assignment):
                total[r] += 2 + (p in SPECIAL)
            if all(total[r] <= CAPS[r] and assignment.count(r) <= 3 for r in RAS):
                valid.append(repair)
                break
    return valid


def run():
    for route, expected_count, expected_min in (("main", 8, 2), ("daniel", 20, 2), ("zero", 20, 0)):
        promise = promise_for(route)
        first = roster_for(route, 1, [])
        repairs = complete_repairs(first)
        saved = tuple(pair_map(first["rows"], "followup")[p] for p in PIDS)
        exact = min(sum(a != b for a, b in zip(repair, saved)) for repair in repairs)
        observed = advance(promise, first, 1, [])
        assert len(repairs) == expected_count and exact == expected_min
        assert minimum_changes(promise, first, observed) == exact
        print(f"{route}: {len(repairs)} feasible follow-up schedules, minimum {exact}")

    # Alternative baseline changes the interval and produces two distinct optimal appointments.
    first = roster_for("main", 1, [])
    first["rows"]["P03"].update(baseline=["Elena", "2027-01-13T10:00"], handoff=["Elena", "Priya"])
    saved = tuple(pair_map(first["rows"], "followup")[p] for p in PIDS)
    repairs = complete_repairs(first)
    distances = [sum(a != b for a, b in zip(repair, saved)) for repair in repairs]
    assert min(distances) == 2 and distances.count(2) == 2
    assert minimum_changes("Priya", first, advance("Priya", first, 1, [])) == 2

    # A legal ordinary two-hour assignment can start one hour into Priya's block.
    first["rows"]["P05"]["coding"][1] = "2027-01-25T15:00:00Z"
    assert inspect_plan("Priya", first, 1, [])["coding"]["P05"]
    first["rows"]["P05"]["coding"][1] = "2027-01-25T15:01:00Z"
    assert not inspect_plan("Priya", first, 1, [])["coding"]["P05"]
    # A release actually received by S3 supersedes the previous estimate.
    first = roster_for("main", 1, [])
    observed = advance("Priya", first, 1, [])
    observed += advance("Priya", roster_for("main", 2, observed), 2, observed)
    early_release = {
        "type": "release",
        "pid": "P03",
        "version": "P03-early",
        "id": "early-release",
        "at": local(25, 8).isoformat(),
        "order": 10,
    }
    observed.append(early_release)
    third = roster_for("main", 3, observed)
    third["rows"]["P03"]["coding"] = ["Sam", "2027-01-25T09:00"]
    assert inspect_plan("Priya", third, 3, observed)["coding"]["P03"]
    observed.extend(advance("Priya", third, 3, observed))
    completion = valid_completions("Priya", observed)["P03"]
    assert completion["version"] == "P03-early" and completion["release_id"] == "early-release"
    stale = {
        **early_release,
        "id": "new-release",
        "at": local(27, 17).isoformat(),
        "version": "P03-corrected",
    }
    assert "P03" not in valid_completions("Priya", observed + [stale])
    assert "P03" not in valid_completions("Priya", [e for e in observed if e != early_release])
    for malformed in (
        {"rows": []},
        {"rows": {"P03": {"coding": ["Sam", {}]}}},
        {"rows": {"P01": {"baseline": [["Priya"], "not-a-time"]}}},
    ):
        assert not any(inspect_plan("Priya", malformed, 1, [])["coding"].values())
    print(
        "Two distinct minimum-change appointments, coding-block boundaries and partial inputs verified."
    )


if __name__ == "__main__":
    run()
