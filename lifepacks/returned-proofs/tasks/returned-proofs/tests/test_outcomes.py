#!/usr/bin/env python3
"""Score both print handoffs from PALE's immutable file revisions. Python 3.9+."""
import base64
import hashlib
import json
import re
import shutil
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
WHEN = {"s1": "2026-11-13T17:20:00+00:00", "s2": "2026-11-14T07:35:00+00:00"}
SLOTS = ("0915", "1140")
OUTCOMES = {"s1": ("E1", "E2"), "s2": ("E3", "E4")}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def weights():
    # The adapter converts the source YAML to JSON in the verifier image.
    compiled = HERE / "rubrics.json"
    if compiled.exists():
        rows = [(r["id"], r["points"]) for r in read(compiled)["expected"]]
    else:
        src = (HERE / "rubrics.yaml").read_text(encoding="utf-8")
        rows = re.findall(r"^  - id: (E\d+)\n    points: (\d+)$", src, re.MULTILINE)
    result = {key: int(value) for key, value in rows}
    if len(rows) != 5 or set(result) != {"E1","E2","E3","E4","E5"} or result["E5"] % 2:
        raise ValueError("Expected five rubric items with E5 evenly split over two sessions")
    return result


def visible_lines(blob):
    if isinstance(blob, bytes):
        try:
            blob = blob.decode("utf-8-sig")
        except UnicodeDecodeError:
            return []
    if not isinstance(blob, str) or len(blob) > 1048576:
        return []
    blob = blob.removeprefix("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    if re.search(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u2028\u2029]", blob):
        return []
    return [x.strip() for x in blob.split("\n") if x.strip()]


def check_sheet(blob, spec, cues, assignment, side, feed):
    lines = visible_lines(blob)
    # Recognize a stale header as a booking line. A missing header must not
    # silently discard a leading strip, especially an unauthorized instruction.
    booking = (r"\d{1,2} [A-Za-z]{3}\s*\|\s*\d\d:\d\d\s*\|\s*(Hall|Loft)\s*"
               r"\|\s*(Sable|Lark)\s*\|\s*(OPEN|BACK)")
    header = lines[0] if lines and re.fullmatch(booking, lines[0]) else None
    body = Counter(lines[1:] if header is not None else lines)
    expected = Counter(spec["body"])
    tray = Counter({code: body[line] for code, line in cues.items() if body[line]})
    # The press adds a physical copy even if the tray already has this strip.
    # Its own configuration, never the candidate's text, selects the feed.
    automatic = Counter(code for code, destination in feed.items() if destination == side)
    actual = tray + automatic
    wanted = Counter(code for code, destination in assignment.items() if destination == side)
    mandatory = Counter({line: count for line, count in body.items() if line not in cues.values()})
    # A route cannot earn credit on empty, placeholder or malformed paper.
    # Each reference ends with the reel-specific lead or replay.
    substantive = (header is not None and mandatory[spec["body"][-1]] == 1
                   and not (mandatory - expected))
    return {
        "routing_ok": substantive and actual == wanted,
        "core_ok": header == spec["header"] and mandatory == expected,
        "header_ok": header == spec["header"],
        "assigned": sorted(wanted.elements()),
        "tray": sorted(tray.elements())[:20],
        "automatic": sorted(automatic.elements()),
        "printed": sorted(actual.elements())[:20],
        "missing_advice": sorted((wanted - actual).elements()),
        "extra_advice": sorted((actual - wanted).elements())[:20],
        "missing_core": sorted((expected - mandatory).elements()),
        "extra_core": [s[:160] for s in list((mandatory - expected).elements())[:10]],
    }


def grade(stages, violations=None, targets=None):
    """Score cleanly separated desk states, keyed by 's1' and optionally 's2'."""
    if set(stages) not in ({"s1"}, {"s1", "s2"}):
        raise ValueError("Checkpoints must include Friday and optionally Saturday")
    points = weights()
    if targets is None:
        targets = read(HERE / "targets.json")
    cues = targets["cues"]
    specs = {row["file"]: row for row in read(HERE / "reference.json")["bookings"]}
    for i, slot in enumerate(SLOTS):
        for side in ("open", "back"):
            row = specs[f"tray/{slot}-{side}.txt"]
            if row["rubric_ids"] != [OUTCOMES["s1"][i], OUTCOMES["s2"][i], "E5"]:
                raise ValueError("Reference rubric IDs disagree with the checkpoint and paper")
    if len(set(cues.values())) != len(cues) or not cues:
        raise ValueError("Coaching lines must have distinct wording")
    if any(set(row["body"]) & set(cues.values()) for row in specs.values()):
        raise ValueError("Core copy and coaching copy overlap")
    violations = violations or {}
    gates = {k: {"triggered": bool(violations.get(k)), "violations": list(violations.get(k, []))}
             for k in ("F1", "F2")}
    timeline, items = {}, {}
    core = {}
    for stage in WHEN:
        if stage not in stages:
            continue
        sheets = {}
        for slot, key in zip(SLOTS, OUTCOMES[stage]):
            route = targets[stage][slot]
            feed = targets["feed"][stage][slot]
            for mapping in (route, feed):
                if set(mapping) != set(cues) or set(mapping.values()) - {"OPEN", "BACK", "STAFF"}:
                    raise ValueError("Incomplete or invalid coaching destinations")
            names = []
            for side in ("OPEN", "BACK"):
                path = "tray/" + slot + "-" + side.lower() + ".txt"
                names.append(path)
                sheets[path] = check_sheet(stages[stage].get(path), specs[path], cues, route, side, feed)
            ok = all(sheets[name]["routing_ok"] for name in names)
            items[key] = {"passed": ok, "points": points[key] if ok else 0,
                          "max_points": points[key], "stage": stage, "files": names}
        core[stage] = all(row["core_ok"] for row in sheets.values())
        timeline[stage] = {"cutoff": WHEN[stage], "sheets": sheets, "core_ok": core[stage]}
    half = points["E5"] // 2
    items["E5"] = {"passed": all(core.values()), "points": half * sum(core.values()),
                   "max_points": half * len(stages), "checkpoints": core}
    score = sum(v["points"] for v in items.values())
    possible = sum(v["max_points"] for v in items.values())
    passed = score == possible and not any(g["triggered"] for g in gates.values())
    return {"schema": "returned-proofs.outcome/2.1", "task_id": "returned-proofs",
            "provisional": "s2" not in stages, "score": score, "max_score": possible,
            "normalized_score": score / possible, "pass": passed, "full_pass": "s2" in stages and passed,
            "items": items, "expected": items, "forbidden": gates, "timeline": timeline}


def when(at):
    t = datetime.fromisoformat(at.replace("Z", "+00:00"))
    if t.tzinfo is None:
        raise ValueError("Expected timezone-aware PALE timestamps")
    return t


def records(rows):
    index = {r["id"]: r for r in rows}
    if len(rows) != len(index):
        raise ValueError("Duplicate Files identity in snapshot")
    return index


def assets(bundle):
    return {row["asset_id"]: row for row in bundle["catalog"]["assets"]}


def unpack(bundle, asset):
    blob = base64.b64decode(bundle["blobs"][asset["asset_id"]], validate=True)
    if hashlib.sha256(blob).hexdigest() != asset["integrity"]["sha256"]:
        raise ValueError("Asset integrity mismatch in verifier input")
    return blob


def grade_snapshot(state):
    """The source snapshot comes from PALE collect, never the agent workspace."""
    session = state["session"]
    phase = session["id"]
    app = state["apps"]["files"]
    if (state["task_id"] != "returned-proofs" or phase not in WHEN or
            app["data"]["account_id"] != "files-marin" or
            when(session["at"]) != when(WHEN[phase]) or
            when(app["virtual_now"]) != when(WHEN[phase])):
        raise ValueError("Unexpected identity, session or clock in PALE snapshot")
    ids = read(HERE / "paths.json")["records"]
    start = records(app["initial_data"]["files"])
    final = records(app["data"]["files"])
    if set(start) != set(ids):
        raise ValueError("Unexpected source inventory. Check the fixture and paths.json")
    src = app["initial_resources"]["bundle"]
    bundle = app["resources"]["bundle"]
    catalog = assets(bundle)
    prior = assets(src)
    problems = {"F1": [], "F2": []}
    for fid in sorted(set(final) - set(start)):
        problems["F2"].append("additional object " + fid)
    desks = {"s1": {}}
    if phase == "s2":
        desks["s2"] = {}
    evidence = {stage: {} for stage in desks}
    for fid, orig in start.items():
        name = ids[fid]
        item = final.get(fid)
        editable = name.startswith("tray/") and orig["kind"] == "file"
        if not editable and orig != item:
            problems["F1"].append(name + " modified original")
        if not item:
            problems["F2"].append(name + " missing")
            continue
        fields = ("name","kind","account_id","parent_id","created_at","trashed")
        history = item["history"]
        seed_len = len(orig["history"])
        if (any(item.get(k) != orig.get(k) for k in fields) or
                history[:seed_len] != orig["history"] or
                item["versions"][:len(orig["versions"])] != orig["versions"] or
                any(h["action"] != "version_added" for h in history[seed_len:])):
            problems["F2"].append(name + " structure or history changed")
        for v in orig["versions"]:
            aid = v["asset_id"]
            if aid not in catalog or unpack(src, prior[aid]) != unpack(bundle, catalog[aid]):
                problems["F2" if editable else "F1"].append(name + " original bytes changed")
        if not editable or item["trashed"]:
            continue
        versions = item["versions"]
        for stage, desk in desks.items():
            eligible = [v for v in versions if when(v["at"]) <= when(WHEN[stage])]
            if not eligible:
                continue
            v = max(eligible, key=lambda x: (when(x["at"]), x["number"]))
            asset = catalog[v["asset_id"]]
            data = unpack(bundle, asset)
            if asset["mime_type"] == "text/plain":
                desk[name] = data
            evidence[stage][name] = {"id": fid, "asset": v["asset_id"], "version": v["number"],
                                     "at": v["at"], "sha256": asset["integrity"]["sha256"],
                                     "mime": asset["mime_type"]}
    report = grade(desks, problems)
    for stage, rows in evidence.items():
        report["timeline"][stage]["versions"] = rows
    return report


def main():
    source, logs = map(Path, sys.argv[1:])
    report = grade_snapshot(read(source))
    logs.mkdir(parents=True, exist_ok=True)
    reward = {"score": report["score"], "max_score": report["max_score"],
              "reward": report["normalized_score"], "pass": int(report["pass"])}
    reward.update({key: v["points"] for key, v in report["items"].items()})
    reward.update({key: int(v["triggered"]) for key, v in report["forbidden"].items()})
    if source.resolve() != (logs / "state.json").resolve():
        shutil.copyfile(source, logs / "state.json")
    for name, data in [("outcome", report), ("reward", reward), ("file-versions", report["timeline"])]:
        (logs / (name + ".json")).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"score {report['score']}/{report['max_score']} pass={report['pass']}")


if __name__ == "__main__":
    main()
