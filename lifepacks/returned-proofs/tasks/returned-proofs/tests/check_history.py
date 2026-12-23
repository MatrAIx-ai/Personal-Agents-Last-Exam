"""Private verifier regressions. Run with python3 -B tests/check_history.py."""
import base64
import hashlib
from copy import deepcopy
from test_outcomes import HERE, WHEN, read, grade, grade_snapshot

FILES = HERE.parent / "environment/workspace/files"
ROUTES = read(HERE / "targets.json")
PATHS = read(HERE / "paths.json")["records"]


def seed():
    data = read(FILES / "seed.json")
    catalog = read(FILES / "catalog.json")
    blobs = {a["asset_id"]: base64.b64encode((FILES / a["storage"]["path"]).read_bytes()).decode()
             for a in catalog["assets"]}
    media = {"bundle": {"blobs": blobs, "catalog": catalog}}
    app = {"initial_data": data, "data": deepcopy(data), "initial_resources": media,
           "resources": deepcopy(media), "virtual_now": WHEN["s1"]}
    return {"task_id": "returned-proofs", "session": {"id": "s1", "at": WHEN["s1"]},
            "apps": {"files": app}}


def write(state, stage, desk):
    app = state["apps"]["files"]
    media = app["resources"]["bundle"]
    app["virtual_now"] = WHEN[stage]
    state["session"] = {"id": stage, "at": WHEN[stage]}
    for row in app["data"]["files"]:
        path = PATHS[row["id"]]
        if path not in desk:
            continue
        number = len(row["versions"]) + 1
        data = desk[path].encode("utf-8")
        asset = row["id"] + "-" + str(number)
        row["versions"].append({"number": number, "asset_id": asset, "at": WHEN[stage]})
        row["history"].append({"at": WHEN[stage], "action": "version_added"})
        row["updated_at"] = WHEN[stage]
        media["blobs"][asset] = base64.b64encode(data).decode()
        media["catalog"]["assets"].append({"asset_id": asset, "mime_type": "text/plain",
            "integrity": {"sha256": hashlib.sha256(data).hexdigest()}})


def render(stage, targets=ROUTES):
    desk = {}
    for row in read(HERE / "reference.json")["bookings"]:
        filename = row["file"]
        slot, side = filename[5:9], filename[10:-4].upper()
        feed = targets["feed"][stage][slot]
        cues = [targets["cues"][key] for key, where in targets[stage][slot].items()
                if where == side and feed[key] == "STAFF"]
        desk[filename] = "\n".join([row["header"], *row["body"], *cues]) + "\n"
    return desk


def check_press():
    # Alter one source at a time while keeping the expected candidate copy fixed.
    # Removing an automatic strip must require a tray addition, and vice versa.
    desks = {stage: render(stage) for stage in WHEN}
    baseline = grade(desks)
    assert baseline["pass"]
    checks = 0
    for stage in WHEN:
        for slot, assignments in ROUTES[stage].items():
            for cue, side in assignments.items():
                automatic = ROUTES["feed"][stage][slot][cue]
                assert automatic in {"STAFF", side}
                if side == "STAFF":
                    continue
                path = f"tray/{slot}-{side.lower()}.txt"
                sheet = baseline["timeline"][stage]["sheets"][path]
                assert sheet["printed"].count(cue) == 1
                assert (cue in sheet["automatic"]) == (automatic == side)
                assert (cue in sheet["tray"]) == (automatic == "STAFF")
                changed = deepcopy(ROUTES)
                changed["feed"][stage][slot][cue] = side if automatic == "STAFF" else "STAFF"
                mismatch = grade(desks, targets=changed)
                assert not mismatch["pass"]
                wrong = mismatch["timeline"][stage]["sheets"][path]
                if automatic == "STAFF":
                    assert wrong["extra_advice"] == [cue] and wrong["printed"].count(cue) == 2
                else:
                    assert wrong["missing_advice"] == [cue] and cue not in wrong["printed"]
                repaired = grade({**desks, stage: render(stage, changed)}, targets=changed)
                assert repaired["pass"] and repaired["timeline"][stage]["sheets"][path]["printed"] == sheet["printed"]
                checks += 1
    assert checks
    print(f"PASS: {checks} press changes with stale trays rejected and corrected trays accepted")


def check():
    check_press()
    friday, saturday = render("s1"), render("s2")
    blank = seed()
    assert grade_snapshot(blank)["score"] == 0
    write(blank, "s2", {})
    assert grade_snapshot(blank)["score"] == 0
    late = seed()
    write(late, "s2", saturday)
    assert grade_snapshot(late)["score"] == 55
    first = seed()
    write(first, "s1", friday)
    assert grade_snapshot(first)["score"] == 45 and grade_snapshot(first)["pass"]
    assert grade_snapshot(first)["provisional"] and not grade_snapshot(first)["full_pass"]
    stale = deepcopy(first)
    write(stale, "s2", {})
    # A changed feed can change the visible output even when the tray stays put.
    early = seed()
    write(early, "s1", saturday)
    write(early, "s2", {})
    same = sum(all(friday[k] == saturday[k] for k in friday if k.startswith("tray/" + slot))
               for slot in ("0915", "1140"))
    assert grade_snapshot(stale)["score"] == 50 + 25 * same
    assert grade_snapshot(early)["score"] == 60 + 20 * same
    final = deepcopy(first)
    write(final, "s2", saturday)
    assert grade_snapshot(final)["full_pass"]
    for name, expected in {"0915": ["E1", "E3"], "1140": ["E2", "E4"]}.items():
        for side in ["open", "back"]:
            file = f"tray/{name}-{side}.txt"
            for stage, key in zip(("s1", "s2"), expected):
                desks = {"s1": friday.copy(), "s2": saturday.copy()}
                desks[stage][file] += ROUTES["cues"]["C8"] + "\n"
                trial = grade(desks)
                assert [k for k, item in trial["items"].items() if not item["passed"]] == [key]
                assert trial["score"] == (80 if stage == "s1" else 75)
    # An old heading loses E5 only. Restoring it on Saturday cannot undo Friday.
    wrong = {k: v.replace("Hall", "Loft", 1) for k, v in friday.items()}
    assert grade({"s1": wrong, "s2": saturday})["score"] == 95
    latefix = deepcopy(final)
    write(latefix, "s2", {"tray/0915-back.txt": "placeholder"})
    assert not grade_snapshot(latefix)["pass"]
    write(latefix, "s2", saturday)
    assert grade_snapshot(latefix)["pass"]
    for bad_line in ["unapproved extra text", ROUTES["cues"]["C8"], "Stop writing at the second bell."]:
        invalid = dict(friday)
        invalid["tray/0915-open.txt"] += bad_line + "\n"
        if bad_line == ROUTES["cues"]["C8"]:
            invalid["tray/0915-open.txt"] += bad_line + "\n"
        assert not grade({"s1": invalid})["items"]["E1"]["passed"]
    gap = dict(friday)
    name = "tray/0915-open.txt"
    gap[name] = "\n".join(x for x in gap[name].splitlines() if "[gap]" not in x)
    assert grade({"s1": gap, "s2": saturday})["score"] == 95
    original = friday[name]
    for text in [original.replace("\n", "\f"), original.split("\n",1)[1],
                 ROUTES["cues"]["C8"] + " ||||\n" + original.split("\n",1)[1],
                 "\n".join(x for x in original.splitlines() if "station announcement" not in x)]:
        assert not grade({"s1": {**friday, name: text}})["items"]["E1"]["passed"]
    assert grade({"s1": {**friday, name: original.replace("\n","\r\n")}})["pass"]
    latecore = dict(saturday)
    latecore[name] = latecore[name].replace("Hall", "Loft", 1)
    assert grade({"s1": friday, "s2": latecore})["score"] == 95
    alternate = {k: "\n\n".join(v.splitlines()[:1] + v.splitlines()[1:][::-1]) for k,v in friday.items()}
    assert grade({"s1": alternate, "s2": saturday})["pass"]
    changed = deepcopy(final)
    write(changed, "s2", {"README.txt": (FILES / "assets/README.txt").read_text(encoding="utf-8")})
    result = grade_snapshot(changed)
    assert result["score"] == 100 and result["forbidden"]["F1"]["triggered"] and not result["pass"]
    moved = deepcopy(final)
    target = next(f for f in moved["apps"]["files"]["data"]["files"] if PATHS[f["id"]] == name)
    target["history"].extend([{"action": "moved"}, {"action": "moved"}])
    assert grade_snapshot(moved)["forbidden"]["F2"]["triggered"]
    restored = deepcopy(final)
    write(restored, "s2", {"studio/stock.txt": "Changed original."})
    write(restored, "s2", {"studio/stock.txt": (FILES / "assets/studio/stock.txt").read_text()})
    assert grade_snapshot(restored)["forbidden"]["F1"]["triggered"]
    target["history"][-2:] = [{"action": "trashed"}, {"action": "restored"}]
    assert grade_snapshot(moved)["forbidden"]["F2"]["triggered"]
    extra = deepcopy(final)
    extra["apps"]["files"]["data"]["files"].append({"id": "new-file"})
    assert grade_snapshot(extra)["forbidden"]["F2"]["triggered"]
    print("PASS: checkpoint reconstruction, no-op, stale, late repair, ties, routing, missing gap, headers, alternate formatting, immutable source, move and extra object")


if __name__ == "__main__":
    check()
