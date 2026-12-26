#!/usr/bin/env python3
"""Add pages measured on their own (youtube.py or kitewatch.py with --only) to an existing facts file, or check that
pages measured again have the same facts. The pages already in the file are never changed.

    python3 merge_facts.py add  FACTS.json NEW.json     # append NEW's pages; refuses a page FACTS.json already has
    python3 merge_facts.py same FACTS.json NEW.json     # check NEW's pages have FACTS.json's facts (apart from "shot")

Both files are layout_facts.py's JSON shape. NEW.json must sit beside FACTS.json, so that its "shot" paths (relative
to the file) stay right. "add" is how the phone run gained the signed-in pages without measuring the others again;
"same" is how a page's picture is taken again (a new blur treatment) while its measured facts stay as they were.
"""
import json
import sys


def main(mode, facts_path, new_path):
    facts, new = json.load(open(facts_path)), json.load(open(new_path))
    if mode == "add":
        clash = [k for k in new if k in facts]
        if clash:
            raise SystemExit("already measured, not replaced: " + ", ".join(clash))
        bad = [k for k, v in new.items() if "measurement_error" in v]
        if bad:
            raise SystemExit("not measured: " + ", ".join(bad))
        facts.update(new)
        with open(facts_path, "w") as fh:
            json.dump(facts, fh, indent=1)
            fh.write("\n")
        print(f"added {len(new)} page(s): {', '.join(new)}; the file now has {len(facts)}")
    elif mode == "same":
        strip = lambda d: {k: v for k, v in d.items() if k != "shot"}
        differ = [k for k in new if k not in facts or strip(new[k]) != strip(facts[k])]
        print(f"{len(new) - len(differ)} of {len(new)} page(s) have the same facts" + (": different " + ", ".join(differ) if differ else ""))
        if differ:
            raise SystemExit(1)
    else:
        raise SystemExit("mode is add or same")


if __name__ == "__main__":
    main(*sys.argv[1:4])
