"""Check both histories, all candidate orientations and shortcut strategies."""
import argparse
import collections
import copy
import hashlib
import itertools
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

PACKAGE = Path(__file__).resolve().parents[2]
TASK = PACKAGE / "tasks/blind-drill"
WORKSPACE = TASK / "environment/workspace"
sys.path.insert(0, str(TASK / "tests"))
import grade


def load(path):
    return json.loads(path.read_text())


def coverage():
    meta = load(WORKSPACE / "meta.json")
    zone = ZoneInfo(meta["timezone"])
    cutoff = datetime.fromisoformat(meta["simulated_time"])
    sources = {}
    dates = collections.defaultdict(list)
    for app, field in (("notes", "created_at"), ("messages", "received_at")):
        seed = WORKSPACE / app / "seed.json"
        days = set()
        for item in load(seed)[app]:
            when = datetime.fromisoformat(item[field])
            assert when.tzinfo and when < cutoff
            if item["id"] == "note-tomorrow":
                assert not item["body"]
                continue
            date = when.astimezone(zone).date().isoformat()
            days.add(date)
            dates[date].append(item["id"])
        sources[app] = dict(file=str(seed.relative_to(PACKAGE)), field=field,
                            sha256=hashlib.sha256(seed.read_bytes()).hexdigest(),
                            dates=len(days), records=len(load(seed)[app]))
    assert len(dates) >= 10 and sum(map(len, dates.values())) == 24
    return dict(snapshot=meta["snapshot_id"], timezone=meta["timezone"], before=cutoff.isoformat(),
                sources=sources, loaded=25, counted=24, excluded={"note-tomorrow": "blank target"},
                invalid_dates=0, earliest=min(dates), latest=max(dates),
                distinct_dates=len(dates), records_by_day=dict(sorted(dates.items())))


# Only the assignment of the two playlists to commutes changes.
RIDES = {"msg-order": (
    "I put the lake cover on the trip to work for both Thursdays. For my early starts next Tuesday and the Monday after, I’ll use the hill cover on the way in. I’ll save the other mix for the trip home each day.",
    "I put the hill cover on the trip to work for both Thursdays. For my early starts next Tuesday and the Monday after, I’ll use the lake cover on the way in. I’ll save the other mix for the trip home each day."
)}


def alternate(messages):
    result = copy.deepcopy(messages)
    for key, texts in RIDES.items():
        msg, = (r for r in result if r["id"] == key)
        msg["text"] = texts[1 - texts.index(msg["text"])]
    return result


def balanced(pairs, catalog):
    codes = [c for pair in pairs for c in pair]
    if len(set(codes)) != 12:
        return False
    for word in ("ship", "sheep"):
        items = [catalog[c] for c in codes if catalog[c][-1] == word]
        for column, goal in enumerate(([3, 3], [2, 2, 2], [2, 2, 2])):
            if sorted(collections.Counter(x[column] for x in items).values()) != goal:
                return False
    return True


def possibilities(book):
    # Interpret the printed sheet independently of the grader's receipt parser.
    catalog = {}
    for line in book["Batch 15"].splitlines()[3:]:
        code, *fields = line.split(" | ")
        catalog[code] = tuple(fields)
    codes = {clip: code for code, clip in catalog.items()}
    assert len(codes) == 36
    choices = {}
    for line in book["Ren’s sheet 14"].splitlines()[3:]:
        num, pace, a, b, c, d, e, f = line.split(" | ")
        choices[pace, num] = [
            tuple(sorted((codes[pace, a, b, w], codes[pace, d, e, v])))
            for w, v in [(c, f), (f, c)]]
    return catalog, choices


def cards(catalog, choices):
    # Each candidate uses three contrasts per speed and either orientation.
    groups = [list(itertools.combinations([k for k in choices if k[0] == pace], 3))
              for pace in ("Slow", "Normal")]
    for slow, normal in itertools.product(*groups):
        for pairs in itertools.product(*(choices[k] for k in slow + normal)):
            if balanced(pairs, catalog):
                yield dict(zip(slow + normal, pairs))


def check(history, notes, messages, choices, valid):
    # Hand reconstruction by original sheet number. '-' means retired.
    stages = {
        "primary": {"Normal": "T--T-R", "Slow": "-RT-R-"},
        "control": {"Normal": "-T-R-T", "Slow": "R-R-T-"},
    }[history]
    goal = {}
    bank, decisions = grade.study(notes, messages)
    for cue, item in decisions.items():
        num = item["attempts"][0]["sheet"]
        key = cue.speed, num
        mark = stages[cue.speed][int(num)-1]
        assert item["stage"] == {"-": "retire", "R": "repair", "T": "transfer"}[mark]
        for index in (0, 1):
            assert tuple(item["attempts"][index]["pair"]) == choices[key][index]
        if mark != "-":
            goal[key] = choices[key]["RT".index(mark)]
    assert len(goal) == 6 and valid.count(goal) == 1
    bank, goals = grade.lesson(notes, messages)
    assert set(goal.values()) == {tuple(g["pair"]) for g in goals.values()}
    def options_known(index):
        fixed = {k: v for k, v in goal.items() if v == choices[k][index]}
        return sum(fixed.items() <= card.items() and all(
            k in fixed or v != choices[k][index] for k, v in card.items()) for card in valid)
    known = dict(eligible=sum(d.keys() == goal.keys() for d in valid),
                 repairs=options_known(0), transfers=options_known(1))
    assert known == dict(eligible=4, repairs=2, transfers=2)
    solution = "\n".join(" ".join(pair) for pair in sorted(goal.values()))
    scores = collections.Counter()
    for card in valid:
        body = "\n".join(" ".join(pair) for pair in card.values())
        items, ok = grade.evaluate(body, bank, goals)
        points = len(set(card.values()) & set(goal.values()))
        assert ok and items["E1"]["points"] == points and items["E2"]["points"] == 1
        scores[1 + points] += 1
    assert scores[7] == 1
    return goal, dict(targets=grade.evidence(goals), solutions=[solution],
                      remaining_if_known=known, score_histogram=dict(sorted(scores.items())))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--copy-to", type=Path)
    args = parser.parse_args()
    notes = load(WORKSPACE / "notes/seed.json")["notes"]
    path = WORKSPACE / "messages/seed.json"
    source = load(path)
    messages = source["messages"]
    control = alternate(messages)
    assert alternate(control) == messages
    assert [x["id"] for x, y in zip(messages, control) if x != y] == list(RIDES)
    catalog, choices = possibilities({n["title"]: n["body"] for n in notes})
    valid = list(cards(catalog, choices))
    assert len(valid) == 76
    report = dict(coverage=coverage(), balanced_candidates=len(valid), changed=list(RIDES))
    a, report["primary"] = check("primary", notes, messages, choices, valid)
    b, report["control"] = check("control", notes, control, choices, valid)
    assert not set(sum(a.values(), ())) & set(sum(b.values(), ()))
    # No E2 point is possible with a uniform orientation. Three E1 hits at most.
    for index, name in enumerate(("repeat_all", "trade_all")):
        assert not any(all(v == choices[k][index] for k, v in d.items()) for d in valid)
        assert all(sum(v == choices[k][index] for k, v in d.items()) == 3 for d in (a, b))
        report[name + "_upper_bound"] = 3
    # Even outside the enumeration, a 4/7 on both would require 3+3 exact pairs and E2.
    mixed = [x+y for x, y in itertools.product(itertools.combinations(a.values(), 3),
                                                itertools.combinations(b.values(), 3))
             if balanced(x+y, catalog)]
    assert not mixed
    report.update(four_points_on_both=len(mixed), cross_score=1)
    if args.copy_to:
        assert PACKAGE not in args.copy_to.resolve().parents
        shutil.copytree(PACKAGE, args.copy_to, ignore=shutil.ignore_patterns("__pycache__"))
        source["messages"] = control
        target = args.copy_to / path.relative_to(PACKAGE)
        target.write_text(json.dumps(source, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
