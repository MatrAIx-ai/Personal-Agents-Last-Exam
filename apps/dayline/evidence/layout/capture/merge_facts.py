#!/usr/bin/env python3
"""Join facts files written by layout_facts.py into one, in the given order, without changing any fact.

    python3 merge_facts.py OUT.json PART.json [PART.json ...] [--only NAME,NAME] [--dedupe]

Each Dayline run is its own Web Host and session, so layout_facts.py measures each run's pages in a call of its own;
this joins the parts into one facts file, pair order kept, and refuses a name that appears twice. Each page's `shot`
path is rewritten relative to OUT, so it still resolves. With --only, OUT keeps just the named pairs, in that order
(the Sports context compares its two pairs against the same references). With --dedupe, a page whose picture is
byte-identical to an earlier page's points to that picture, and the copy is deleted (two states that render the same).
"""
import hashlib, json, os, sys

args = sys.argv[1:]
only, dedupe = None, "--dedupe" in args
args = [a for a in args if a != "--dedupe"]
if "--only" in args:
    i = args.index("--only")
    only = args[i + 1].split(",")
    del args[i:i + 2]
out, parts = args[0], args[1:]
merged = {}
for part in parts:
    for name, facts in json.load(open(part)).items():
        if name in merged:
            sys.exit(f"{name} is in two parts")
        if facts.get("shot"):
            shot = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(part)), facts["shot"]))
            facts["shot"] = os.path.relpath(shot, os.path.dirname(os.path.abspath(out)))
        merged[name] = facts
if only:
    merged = {name: merged[name] for name in only}
if dedupe:
    base, seen = os.path.dirname(os.path.abspath(out)), {}
    for name, facts in merged.items():
        if not facts.get("shot"):
            continue
        path = os.path.join(base, facts["shot"])
        digest = hashlib.sha256(open(path, "rb").read()).hexdigest()
        if digest in seen and seen[digest] != facts["shot"]:
            os.remove(path)
            print(f"{name}: the same picture as {seen[digest]}")
            facts["shot"] = seen[digest]
        else:
            seen.setdefault(digest, facts["shot"])
json.dump(merged, open(out, "w"), indent=1)
print(f"{len(merged)} pages -> {out}: {', '.join(merged)}")
