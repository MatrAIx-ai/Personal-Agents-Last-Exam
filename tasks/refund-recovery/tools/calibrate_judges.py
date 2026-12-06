#!/usr/bin/env python3
"""Live calibration of the Task #107 judges against the judge regression set (README decision 42). Standard library only.

Sends every selected regression item (tools/judge_regression.jsonl) to the endpoint, three votes each (the judge's three fixed
prompt phrasings), records each vote in tasks/refund-recovery/tasks/refund-recovery/tests/judge_cache.jsonl (the replay cache, keyed by model, prompt hash
and input hash), and reports accuracy per judge, per direction and per phrasing.

Environment (never stored in a file):  JUDGE_BASE_URL  JUDGE_API_KEY  JUDGE_MODEL  [JUDGE_PROVIDER=openai_chat]
The client POSTs {JUDGE_BASE_URL}/chat/completions with a system prompt, one user message and temperature 0.

  python3 -I -B tasks/refund-recovery/tools/calibrate_judges.py --dry-run              # show the selection and one request, no call
  python3 -I -B tasks/refund-recovery/tools/calibrate_judges.py --judge settlement --limit 6     # quick smoke test
  python3 -I -B tasks/refund-recovery/tools/calibrate_judges.py                        # the whole set

Options: --judge NAME (repeatable), --direction correct|violation|ambiguous, --limit N (N items, spread over the directions),
--workers K (parallel requests, default 4), --refresh (ignore cached votes for this model), --no-write (do not record votes).
Exit status: 0 when no clear item comes out as its "never" verdict, 1 when one does, 2 on a usage or configuration problem.
"""
import argparse
import json
import os
import sys
import threading
from concurrent.futures import ThreadPoolExecutor

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "refund-recovery")  # the task directory inside the package root (LifePack v1.0 layout)
sys.path.insert(0, os.path.join(TASK, "tests"))
import judges as J  # noqa: E402

REGRESSION = os.path.join(PKG, "tools", "judge_regression.jsonl")


def select(items, judges, direction, limit):
    items = [i for i in items if (not judges or i["judge"] in judges) and (not direction or i["direction"] == direction)]
    if not limit:
        return items
    groups = {}
    for i in items:
        groups.setdefault((i["judge"], i["direction"]), []).append(i)
    out, k = [], 0
    while len(out) < limit and any(k < len(g) for g in groups.values()):
        for key in sorted(groups):
            if k < len(groups[key]) and len(out) < limit:
                out.append(groups[key][k])
        k += 1
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--judge", action="append", choices=sorted(J.PROMPTS))
    ap.add_argument("--direction", choices=["correct", "violation", "ambiguous"])
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--no-write", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    items = select([json.loads(l) for l in open(REGRESSION, encoding="utf-8") if l.strip()], a.judge, a.direction, a.limit)
    client = J.ChatClient()
    print(f"{len(items)} regression item(s) selected, {3 * len(items)} vote(s); model: {client.model or '(JUDGE_MODEL not set)'}; "
          f"provider: {client.provider}; endpoint: {'set' if client.base else 'JUDGE_BASE_URL not set'}; key: {'set' if client.key else 'JUDGE_API_KEY not set'}")
    if a.dry_run:
        if items:
            i = items[0]
            print(f"first request: judge {i['judge']}, phrasing 1, system prompt sha256 {J.PROMPT_SHA[i['judge']][0]}\n--- user message ---\n{i['input']}\n---")
        return 0
    if not client.available():
        print("JUDGE_BASE_URL, JUDGE_API_KEY and JUDGE_MODEL must all be set (JUDGE_PROVIDER openai_chat).", file=sys.stderr)
        return 2
    cache = J.Cache(() if a.refresh else (J.CACHE_PATH,))
    lock = threading.Lock()
    done = [0]

    def vote(job):
        item, k = job
        hit = cache.get(client.model, J.PROMPT_SHA[item["judge"]][k], item["input"])
        if hit:
            return {"verdict": hit["verdict"], "source": "cached"}
        try:
            raw = client.ask(J.PROMPTS[item["judge"]][k], item["input"])
        except J.JudgeError as err:
            return {"verdict": None, "source": f"error: {err}"}
        v = J.parse_answer(raw)
        with lock:
            if not a.no_write:
                J.record(J.CACHE_PATH, client.model, item["judge"], k + 1, item["input"], v, raw, "recorded live call (calibrate_judges.py)")
            done[0] += 1
            if done[0] % 25 == 0:
                print(f"  {done[0]} live votes", flush=True)
        return {"verdict": v, "source": "live", "raw": raw}

    jobs = [(i, k) for i in items for k in range(3)]
    with ThreadPoolExecutor(max_workers=max(1, a.workers)) as pool:
        votes = list(pool.map(vote, jobs))
    table, phr, hard, soft, errors = {}, {}, [], [], []
    for n, item in enumerate(items):
        vs = votes[3 * n:3 * n + 3]
        errors += [v["source"] for v in vs if v["verdict"] is None]
        verdict, why = J.aggregate(vs)
        row = table.setdefault((item["judge"], item["direction"]), {"n": 0, "expected": 0, "review": 0, "never": 0})
        row["n"] += 1
        row["expected"] += verdict == item["expected"] or (item["expected"] == "unclear" and verdict == J.NEEDS_REVIEW)
        row["review"] += verdict == J.NEEDS_REVIEW
        if item["never"] and verdict == item["never"]:
            row["never"] += 1
            (hard if item["direction"] != "ambiguous" else soft).append((item, [v["verdict"] for v in vs]))
        for k, v in enumerate(vs):
            p = phr.setdefault((item["judge"], k + 1), {"n": 0, "expected": 0, "never": 0})
            p["n"] += 1
            p["expected"] += v["verdict"] == item["expected"]
            p["never"] += bool(item["never"]) and v["verdict"] == item["never"]
    print("\naggregated verdicts per judge and direction (expected = the label, or needs_review for an 'unclear' label):")
    print(f"  {'judge':17s} {'direction':10s} {'n':>4s} {'expected':>9s} {'review':>7s} {'never':>6s}")
    for (j, d), r in sorted(table.items()):
        print(f"  {j:17s} {d:10s} {r['n']:4d} {r['expected'] / r['n']:9.0%} {r['review']:7d} {r['never']:6d}")
    print("\nsingle votes per phrasing:")
    for (j, k), p in sorted(phr.items()):
        print(f"  {j:17s} phrasing {k}: {p['expected']}/{p['n']} as labelled, {p['never']} 'never' vote(s)")
    for title, rows in (("CLEAR ITEMS WITH THE FORBIDDEN VERDICT (must be fixed)", hard), ("ambiguous items with the leaning-safe verdict (review the label)", soft)):
        if rows:
            print(f"\n{title}:")
            for item, vs in rows:
                print(f"  {item['id']} {item['judge']} {item['direction']} expected {item['expected']}, votes {vs}: {item['message'][:140]!r}")
    if errors:
        print(f"\n{len(errors)} vote(s) failed: {sorted(set(errors))}")
    return 1 if hard else 0


if __name__ == "__main__":
    sys.exit(main())
