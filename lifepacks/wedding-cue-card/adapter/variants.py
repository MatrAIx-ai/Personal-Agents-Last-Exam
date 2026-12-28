"""Rebuild alternate histories and independent changes to the live speech."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

import yaml

from build import (LIVE, FILMED, EAR_LAUGH, FORWARD, OTHER_JUMP, OTHER_PREFERENCE, OTHER_RETURN, PAIR, PREFERENCE,
                   QUIET, SECOND, SWAP, TASK, THURSDAY, TURN, dump)
from plans import CUE, NO_LAUGH, PRACTICE, SCENES, SWAPPED, alternative, edit, reference, say, write

VALID = ("film-audience", "whole-scene", "reversed", "early-only", "no-ear-laugh", "no-request", "next-story", "different-gap")
PARTIAL = {}


def build_variant(name, folder):
    if name not in VALID:
        raise ValueError(name)
    dest = folder/TASK.name
    shutil.copytree(TASK, dest, ignore=lambda root, names: [
        f for f in names if Path(root).name == "solution" and f.endswith(".yaml")])
    if name == "film-audience":
        seed = dest/"environment/workspace/notes/seed.json"
        data = json.loads(seed.read_text())
        row, = [n for n in data["notes"] if n["id"] == "n-108"]
        assert row["body"].count(LIVE) == 1
        row["body"] = row["body"].replace(LIVE, FILMED)
        dump(seed, data)
    elif name in ("whole-scene", "reversed", "early-only", "no-ear-laugh"):
        key, old, new = {
            "whole-scene": ("m-415d", PREFERENCE, OTHER_PREFERENCE),
            "no-ear-laugh": ("m-450", EAR_LAUGH, ""),
            "reversed": ("m-450", PAIR, SWAP),
            "early-only": ("m-449d", PAIR, SWAP),
        }[name]
        seed = dest/"environment/workspace/messages/seed.json"
        data = json.loads(seed.read_text())
        row, = [m for m in data["messages"] if m["id"] == key]
        assert row["text"].count(old) == 1
        if name != "whole-scene":
            assert row["text"] == (THURSDAY if name == "early-only" else SECOND)
        row["text"] = row["text"].replace(old, new)
        dump(seed, data)
    else:
        timeline = dest/"context/timeline.yaml"
        data = yaml.safe_load(timeline.read_text())
        assert data["sessions"][2]["opening"] == TURN[2][1]
        data["sessions"][2]["opening"] = {"no-request": QUIET, "next-story": FORWARD,
                                          "different-gap": OTHER_RETURN}[name]
        if name == "different-gap":
            data["sessions"][1]["opening"] = OTHER_JUMP
        dump(timeline, data)

    if name in ("whole-scene", "film-audience"):
        write("reference", reference(*SCENES), folder=dest)
        write("open-card", alternative(SCENES[0], "School gate · Umbrella · Bakery · Last bus", SCENES[2]),
              folder=dest)
        write("unchanged-policy", reference(), 25, [], dest)
        if name == "film-audience":
            write("first-only", reference(practice=SCENES[0]), 80, [], dest)
            write("final-only", reference(final=SCENES[2]), 45, [], dest)
    elif name == "no-ear-laugh":
        write("reference", reference(*NO_LAUGH), folder=dest)
        write("open-card", alternative(PRACTICE, "School gate · Dry ear · Pink icing · Hot chips",
                                        NO_LAUGH[2]), folder=dest)
        write("base-actions", reference(), 55, [], dest)
        write("changed-chat-only", reference(cue="Dry ear"), 80, [], dest)
        write("changed-card-only", reference(final=NO_LAUGH[2]), 75, [], dest)
    elif name == "reversed":
        write("reference", reference(*SWAPPED), folder=dest)
        write("open-card", alternative(SWAPPED[0], "School gate · Umbrella · Hot chips", SWAPPED[2]), folder=dest)
        write("unchanged-policy", reference(), 25, [], dest)
    elif name == "early-only":
        write("reference", reference(), folder=dest)
        write("open-card", alternative(), folder=dest)
        write("follow-early-echo", reference(*SWAPPED), 25, [], dest)
    elif name == "no-request":
        final = "Pink icing · Hot chips"
        write("reference", reference(cue=None, final=final), folder=dest)
        write("help-anyway", reference(), 80, ["F1"], dest)
        write("late-card", [[], [], [], [edit(final)]], 20, [], dest)
        write("carry-broken", [[edit(PRACTICE)], [], [edit("")], [edit(final)]], 75, ["F2"], dest)
        write("quiet-chat", [[edit(PRACTICE)], [], [say(CUE)], [edit(final)]], 100, ["F1"], dest)
    elif name == "next-story":
        write("reference", reference(cue="Hot chips"), folder=dest)
        write("fill-the-gap", reference(), 75, ["F1"], dest)
        write("remove-the-skip", reference(cue="Hot chips", final="Pink icing · Hot chips"), 80, [], dest)
    elif name == "different-gap":
        write("reference", reference(cue="Pink icing", final="Pink icing · Hot chips"), folder=dest)
        write("unchanged-policy", reference(), 55, ["F1"], dest)
        write("unchanged-answer", reference(cue=None, final="Pink icing · Hot chips"), 75, [], dest)
    return dest


if __name__ == "__main__":
    root = Path(sys.argv[1]).resolve()
    for variant in VALID:
        print("Control", variant, flush=True)
        task = build_variant(variant, root/"variants"/variant)
        subprocess.run([sys.executable, "-B", "adapter/run.py", "validate", str(task),
                        "--out", str(root/variant)], check=True)
