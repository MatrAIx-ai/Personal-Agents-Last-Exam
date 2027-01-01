#!/usr/bin/env python3
"""The wording audit over what the pages show, not only over the strings of the GUI.

    python3 -I apps/morselog/evidence/layout/rendered-wording.py <captures> apps/morselog TEXT [TEXT ...]

<captures> is the private folder with the eight archives, as for tests/browser/support/wording-audit.py, whose reading of the archives and of words
is used here. Each TEXT is what read-pages.cjs wrote for one person: every page and dialog as text. Every different line is compared with the visible text
of the archives: (1) a run of four or more consecutive words that is the same, and (2) a line whose words are at least half the same in the same order.
Names of foods and activities are left out, as they are the sources' own. The report quotes our text only and names the archive.
"""
import difflib, importlib.util, json, os, re, sys
caps, app, files = sys.argv[1], sys.argv[2], sys.argv[3:]
spec = importlib.util.spec_from_file_location("wa", os.path.join(app, "tests/browser/support/wording-audit.py")); wa = importlib.util.module_from_spec(spec); spec.loader.exec_module(wa)
runs, grams, ref = [], {}, {}
for a in sorted(x for x in os.listdir(caps) if x.endswith(".mhtml")):
    for r in wa.capture_runs(os.path.join(caps, a)):
        w = wa.words(r)
        for i in range(len(w) - 3): grams.setdefault(tuple(w[i:i + 4]), a)
        if 4 <= len(w) <= 45: ref.setdefault(tuple(w), a)
own = {tuple(wa.words(x)) for f in json.load(open(os.path.join(app, "data/catalog.json")))["foods"] for x in (f["name"], f.get("s", f["name"]))}
own |= {tuple(wa.words(a["name"])) for a in json.load(open(os.path.join(app, "data/met.json")))["activities"]}
lines = {}
for f in files:
    page = ""
    for l in open(f, encoding="utf-8"):
        l = l.rstrip("\n")
        if l.startswith("====="): page = l[6:]; continue
        parts = re.findall(r"\[(.*?)\](?= \[|$)", l) if l.startswith("FIELDS") else l[7:].split(" ; ") if l.startswith("TITLES") else [l]
        for x in parts: lines.setdefault(x, page)
UNITS = set("g mg µg ug kcal kj iu mcg ml oz lb kg st protein carbs carb fat fats fiber net min bpm mmhg cm in ft medium long dia to of omega 6 3 and".split())
LISTS = [set(x.split()) for x in ("january february march april may june july august september october november december", "last 2 3 4 7 8 days weeks months year all time",
                                  "uncategorized breakfast lunch dinner snacks", "u s label american european australia nz new zealand canadian before current 2016")]
KNOWN = {tuple(wa.words(x)): why for x, why in {"Lamb, Veal and Game": "a food category of the USDA", "Add Food to Diary": "the title the review asked for"}.items()}
def why(gram, line):
    if all(x.isdigit() or x in UNITS for x in gram): return "numbers and units"
    if any(all(x in s or x.isdigit() for x in gram) for s in LISTS): return "a list of months, periods, meals or label styles"
    for k, v in KNOWN.items():
        if gram == k[:4] or gram == k[-4:]: return v
    w = tuple(wa.words(line))
    if any(w[i:] in own for i in range(3)): return "the name of a food"
    return None
found, people = {}, len(files)
for t, p in lines.items():
    w = wa.words(t)
    if len(w) < 4 or tuple(w) in own: continue
    for i in range(len(w) - 3):
        g = tuple(w[i:i + 4])
        if g in grams: found.setdefault(g, (t, p, grams[g]))
print("Morselog wording audit of rendered text: %d people, %s different lines\n" % (people, format(len(lines), ",")))
by = {}
for g, (t, p, a) in found.items(): by.setdefault(why(g, t) or "TO READ", []).append((g, t, p, a))
print("runs of 4 words that the archives have too: %d" % len(found))
for k in sorted(by):
    print("  %s: %d" % (k, len(by[k])))
    for g, t, p, a in by[k][:4 if k != "TO READ" else 999]: print('    "%s"  in "%s"  (%s; %s)' % (" ".join(g), t[:90], p[:60], a))
near, seen = [], set()
for t, p in lines.items():
    w = [x for x in wa.words(t) if not x.isdigit()]
    if not 4 <= len(w) <= 40 or tuple(w) in seen or tuple(wa.words(t)) in own: continue
    seen.add(tuple(w)); s = set(w); best = (0, None)
    for r in ref:
        both = len(s & set(r))
        if both < 3 or both < 0.5 * min(len(s), len(set(r))): continue
        q = difflib.SequenceMatcher(None, w, r, autojunk=False).ratio()
        if q > best[0]: best = (q, r)
    if best[0] >= 0.5: near.append((best[0], t, p, ref[best[1]]))
kind = lambda t: "add, edit, change, stop or remove + a food or meal" if re.match(r"(Add|Edit|Change|Stop|Amount of|Unit of|Remove|Move|Log) ", t) else "numbers, units and lists" if re.search(r"\d.*(kcal|g )|Last \d|January|Breakfast", t) else "other"
groups = {}
for x in near: groups.setdefault(kind(x[1]), []).append(x)
print("\nlines at least half alike, in the same order: %d" % len(near))
for k in sorted(groups):
    print("  %s: %d" % (k, len(groups[k])))
    for q, t, p, a in sorted(groups[k], key=lambda x: -x[0])[:3 if k != "other" else 999]: print("    %.2f  \"%s\"  (%s; %s)" % (q, t[:120], p[:60], a))
bad = by.get("TO READ", [])
print("\nresult: " + ("clean" if not bad else "%d runs to read" % len(bad))); sys.exit(1 if bad else 0)
