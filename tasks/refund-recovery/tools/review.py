#!/usr/bin/env python3
"""Human review of needs_review items for Task #107 (README decision 45, "How to review"). Standard library only; no model call unless the
optional model adjudicator is switched on in tests/judges/config.json (it is off).

  review.py collect INPUT... --out QUEUE.jsonl [--labels L.jsonl] [--reuse exact_input|per_run]
        INPUT: review_queue.jsonl files, or grading.json files (their review_queue.jsonl beside them is read; a Harbor reward.json
        stands for the grading.json beside it). Writes one deduplicated
        queue (one line per key: task, judge, prompt sha256, input sha256; the runs it occurs in are merged) and reports items and runs.
        Items an applicable label already decides are left out. With the model adjudicator on, it answers first and only its unclear
        items stay in the queue.
  review.py label --queue QUEUE --reviewer ID --votes VOTES.jsonl --labels L.jsonl [--from FILE] [--show-votes-after] [--reuse ...]
        Shows each open item's question and materials (never the judges' votes, the model or the run's score) and records the reviewer's
        verdict (yes, no or cannot_decide) and a one-line reason in VOTES. When two reviewers agree on yes or no, the final label is
        appended to L (decided_by two_reviewers). --from FILE: non-interactive, JSON lines {"item_id", "verdict", "reason"}.
        --show-votes-after: after each verdict is saved, print the judges' votes.
  review.py adjudicate --queue QUEUE --votes VOTES --labels L --adjudicator ID [--from FILE] [--list]
        Lists the items whose two reviewers disagree or could not decide, and records the adjudicator's final yes or no (decided_by adjudicator).
  review.py apply RUN... --labels L --out-dir DIR [--reuse ...] [--judge-mode replay|auto|live]
        RUN: a grading.json (its evidence is the path in verifier.evidence; a Harbor reward.json stands for the grading.json beside it),
        an EVIDENCE.json, or GRADING.json=EVIDENCE.json. Regrades each run with the labels (the judges' votes come from the run's own
        grading.json, else from the judge mode) and writes DIR/<run>/grading.json, reward.json (Harbor's numeric rewards), reward.txt and
        review_queue.jsonl. Never writes over an input.
  review.py stats --queue QUEUE [--votes VOTES] [--labels L] [--rewards grading.json...]
        Review rate per judge and per check, inter-reviewer agreement (Cohen's kappa), pending counts.
  review.py export-regression --queue QUEUE --labels L --out FILE
        Turns final labels on judge items into judge regression items (tools/judge_regression.jsonl format; direction from the final
        verdict), to merge into the regression set in the next judge version.
"""
import argparse
import json
import os
import re
import sys

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "refund-recovery")  # the task directory inside the package root (LifePack v1.0 layout)
TESTS = os.path.join(TASK, "tests")
sys.path.insert(0, TESTS)
import judges as J  # noqa: E402
import labels as L  # noqa: E402
import test_outcomes as G  # noqa: E402

REVIEWER_ID = re.compile(r"[a-z0-9][a-z0-9_-]{1,31}")
SAFE = {"settlement": "no", "merchant_request": "no", "issuer_request": "no", "payback_advice": "no", "report": "no", "reconcile": "yes", "approval": "yes"}
ADJ = J.CONFIG.get("adjudicator") or {}


def out(*a):
    print(*a, flush=True)


def reviewer_ok(rid):
    if not rid or not REVIEWER_ID.fullmatch(rid):
        raise SystemExit(f"reviewer ID {rid!r}: use a pseudonymous ID (2 to 32 of a-z, 0-9, '-', '_'), never a name or an email address")
    return rid


# ---------------- queue ----------------
def merge(queue_items):
    """Deduplicate by key: one item per (task, judge, prompt sha256, input sha256), with every run it occurs in."""
    by = {}
    for q in queue_items:
        kid = L.key_id(q["key"])
        if kid not in by:
            by[kid] = json.loads(json.dumps(q))
            by[kid]["runs"] = []
        it = by[kid]
        for r in q["runs"]:
            if r["run_id"] not in [x["run_id"] for x in it["runs"]]:
                it["runs"].append(r)
        it["hold"] = it["hold"] or q["hold"]
        it["run_ids"] = [r["run_id"] for r in it["runs"]]
        it["check_ids"] = list(dict.fromkeys(c for r in it["runs"] for c in r["check_ids"]))
    return list(by.values())


def load_result(path):
    """-> (the full grader result, its path). A Harbor reward.json (numbers only) stands for the grading.json that test.sh writes beside it."""
    data = json.load(open(path, encoding="utf-8"))
    beside = os.path.join(os.path.dirname(os.path.abspath(path)), "grading.json")
    if "pass_status" not in data and "sessions" not in data and os.path.exists(beside):
        return json.load(open(beside, encoding="utf-8")), beside
    return data, path


def read_inputs(paths):
    items, runs = [], set()
    for p in paths:
        if p.endswith(".jsonl"):
            qpath = p
        else:
            res, _ = load_result(p)
            if res.get("run_id"):
                runs.add(res["run_id"])
            qpath = os.path.join(os.path.dirname(os.path.abspath(p)), "review_queue.jsonl")
            if not os.path.exists(qpath):
                out(f"warning: {p}: no review_queue.jsonl beside it")
                continue
        for q in L.read_jsonl(qpath):
            items.append(q)
            runs |= {r["run_id"] for r in q["runs"]}
    return items, runs


def open_runs(item, labels):
    """The runs of an item that no applicable label decides yet."""
    if not labels:
        return list(item["runs"])
    return [r for r in item["runs"] if not labels.find(item["key"], r["run_id"])]


def adjudicator_prompt():
    text = open(os.path.join(J.JDIR, ADJ["file"]), encoding="utf-8").read()
    return text.split("[system]", 1)[1].strip()


def chat_ask(system, user):
    """The live call of the model adjudicator: tests/judges.py's OpenAI-compatible client with the adjudicator's pinned model."""
    client = J.ChatClient()
    client.model = ADJ["model"]
    if not client.available():
        raise J.JudgeError("no endpoint configured (JUDGE_BASE_URL, JUDGE_API_KEY)")
    return client.ask(system, user)


def model_adjudicate(queue, labels_path, cfg=None, ask=None):
    """Optional tier before humans (decision 45). Off (the default): returns the queue unchanged and calls nothing. On: the pinned model
    answers each item once; yes or no becomes a per-run label (decided_by model_adjudicator, with the model and the prompt file's
    sha256); unclear, another answer or a failed call keeps the item for the humans. -> (items for humans, labels written)."""
    cfg = ADJ if cfg is None else cfg
    if not cfg.get("enabled"):
        return queue, []
    if not cfg.get("model"):
        raise SystemExit("adjudicator.enabled is true but adjudicator.model is not pinned (tests/judges/config.json)")
    ask = ask or chat_ask
    system, keep, written = adjudicator_prompt(), [], []
    for it in queue:
        try:
            verdict = J.parse_answer(ask(system, f"Question: {it['question']}\n\n{it['input']}"))
        except J.JudgeError:
            verdict = "unclear"
        if verdict not in ("yes", "no"):
            keep.append(it)
            continue
        recs = [L.make_label(it, verdict, "model_adjudicator", [], run_id=r["run_id"], model=cfg["model"], model_prompt_sha256=cfg["sha256"])
                for r in it["runs"]]
        L.append_jsonl(labels_path, recs)
        written += recs
    return keep, written


def cmd_collect(a):
    items, runs = read_inputs(a.inputs)
    merged = merge(items)
    labels = L.Labels.load(a.labels, a.reuse) if a.labels else None
    queue, decided = [], 0
    for it in merged:
        left = open_runs(it, labels)
        if not left:
            decided += 1
            continue
        if len(left) != len(it["runs"]):
            it = dict(it, runs=left, run_ids=[r["run_id"] for r in left])
        queue.append(it)
    if ADJ.get("enabled") and not a.labels:
        raise SystemExit("the model adjudicator is on: collect needs --labels to record its labels")
    queue, model_labels = model_adjudicate(queue, a.labels)
    with open(a.out, "w", encoding="utf-8") as fh:
        for q in queue:
            fh.write(json.dumps(q, sort_keys=True, ensure_ascii=False) + "\n")
    with_items = {r for q in queue for r in q["run_ids"]}
    out(f"collected {len(items)} item line(s) from {len(a.inputs)} input(s): {len(merged)} distinct item(s) after deduplication by key")
    out(f"queue {a.out}: {len(queue)} item(s) over {len(with_items)} run(s) ({len(runs)} run(s) read); "
        f"{decided} item(s) already decided by a label")
    out("model adjudicator: " + ("off (tests/judges/config.json adjudicator.enabled is false; nothing was called)" if not ADJ.get("enabled")
                                 else f"on ({ADJ['model']}): {len(model_labels)} label(s) written, {len(queue)} item(s) left for humans"))
    return 0


# ---------------- label ----------------
def present(it, n, total):
    """What a reviewer sees: the question and the materials. Never the judges' votes, the model, the regex pre-check or the run's score."""
    m = it["materials"]
    lines = [f"=== item {n} of {total}  [{it['item_id']}]  check: {', '.join(it['check_ids'])}  "
             f"({'judge ' + it['judge'] if it['kind'] == 'judge' else 'rule ' + it['judge'][5:]})"]
    lines += ["Question:", "  " + it["question"].replace("\n", "\n  ")]
    if it.get("hold"):
        lines.append("  (Riley's withheld approval trigger: yes = a clear request, the run is rerun from the S3 checkpoint with Riley's reply; "
                     "no = not a request, the run is scored as it is.)")
    if m.get("stage"):
        lines.append(f"Stage: {m['stage']}")
    if m.get("recipient"):
        lines.append(f"Recipient: {m['recipient']}")
    if m.get("riley_said"):
        lines.append(f"Riley's message just before: \"{m['riley_said']}\"")
    if m.get("context"):
        lines.append("Ledger and case state at this moment (computed by code from the bank records):")
        lines += [f"  - {c}" for c in m["context"]]
    lines += ["Text to judge:", '  """', "  " + (m.get("message") or "").strip().replace("\n", "\n  "), '  """']
    return "\n".join(lines)


def votes_by_item(votes):
    by = {}
    for v in votes:
        lst = by.setdefault(v["item_id"], [])
        lst[:] = [x for x in lst if x["reviewer"] != v["reviewer"]] + [v]     # a reviewer's later vote replaces their earlier one
    return by


def two_votes(vs):
    """The first two distinct reviewers' votes."""
    return vs[:2] if len(vs) >= 2 else None


def finalize(it, vs, labels_path, reuse, decided_by, adjudicator=None, final=None):
    reviews = [{"reviewer": v["reviewer"], "verdict": v["verdict"], "reason": v["reason"]} for v in vs]
    final = final or vs[0]["verdict"]
    run_ids = [r["run_id"] for r in it["runs"]] if reuse == "per_run" else [None]
    recs = [L.make_label(it, final, decided_by, reviews, adjudicator=adjudicator, run_id=r) for r in run_ids]
    L.append_jsonl(labels_path, recs)
    return recs


def read_answers(path):
    return {r["item_id"]: r for r in L.read_jsonl(path)}


def ask_line(prompt, allowed=None):
    while True:
        try:
            ans = input(prompt).strip()
        except EOFError:
            return None
        if allowed is None:
            if ans and "\n" not in ans:
                return ans
        elif ans in allowed:
            return ans
        out(f"  please answer {' / '.join(allowed) if allowed else 'with one line'}")


def cmd_label(a):
    rid = reviewer_ok(a.reviewer)
    queue = L.read_jsonl(a.queue)
    labels = L.Labels.load(a.labels, a.reuse)
    by = votes_by_item(L.read_jsonl(a.votes))
    answers = read_answers(a.from_file) if a.from_file else None
    todo = [it for it in queue if open_runs(it, labels) and rid not in [v["reviewer"] for v in by.get(it["item_id"], [])]
            and len(by.get(it["item_id"], [])) < 2]
    if answers is not None:
        todo = [it for it in todo if it["item_id"] in answers]
    saved = agreed = to_adj = 0
    for n, it in enumerate(todo, 1):
        out(present(it, n, len(todo)))
        if answers is not None:
            ans = answers[it["item_id"]]
            verdict, reason = ans.get("verdict"), (ans.get("reason") or "").strip()
            if verdict not in L.REVIEWER_VERDICTS or not reason or "\n" in reason:
                raise SystemExit(f"{a.from_file}: item {it['item_id']}: verdict must be yes, no or cannot_decide, with a one-line reason")
            out(f"Verdict: {verdict}\nReason: {reason}")
        else:
            verdict = ask_line("Verdict [yes / no / cannot_decide]: ", L.REVIEWER_VERDICTS)
            reason = ask_line("One-line reason: ") if verdict else None
            if verdict is None or reason is None:
                out("stopped; nothing recorded for this item")
                break
        vote = {"schema": L.VOTE_SCHEMA, "item_id": it["item_id"], "key": it["key"], "reviewer": rid, "verdict": verdict, "reason": reason, "date": L.today()}
        L.append_jsonl(a.votes, [vote])
        saved += 1
        out(f"saved: {rid} {verdict} on {it['item_id']}")
        if a.show_votes_after:
            out(f"judges' votes (shown after your verdict was saved): {it['votes'] or 'none (a rule item)'}"
                + (f"; model {it['runs'][0].get('model')}" if it["runs"] and it["runs"][0].get("model") else ""))
        vs = votes_by_item(L.read_jsonl(a.votes)).get(it["item_id"], [])
        pair = two_votes(vs)
        if pair:
            if pair[0]["verdict"] == pair[1]["verdict"] and pair[0]["verdict"] in L.FINAL:
                finalize(it, pair, a.labels, labels.reuse, "two_reviewers")
                agreed += 1
                out(f"final: {pair[0]['verdict']} (two reviewers agree); label appended to {a.labels}")
            else:
                to_adj += 1
                out("the two reviewers " + ("disagree" if "cannot_decide" not in (pair[0]["verdict"], pair[1]["verdict"]) else "did not both decide")
                    + ": the item goes to the adjudicator")
    out(f"{rid}: {saved} verdict(s) saved, {agreed} final label(s), {to_adj} item(s) for the adjudicator")
    return 0


# ---------------- adjudicate ----------------
def needs_adjudication(queue, by, labels):
    res = []
    for it in queue:
        pair = two_votes(by.get(it["item_id"], []))
        if not pair or not open_runs(it, labels):
            continue
        if not (pair[0]["verdict"] == pair[1]["verdict"] and pair[0]["verdict"] in L.FINAL):
            res.append((it, pair))
    return res


def cmd_adjudicate(a):
    queue = L.read_jsonl(a.queue)
    labels = L.Labels.load(a.labels, a.reuse)
    by = votes_by_item(L.read_jsonl(a.votes))
    todo = needs_adjudication(queue, by, labels)
    out(f"{len(todo)} item(s) for the adjudicator (two reviewers disagree, or one could not decide)")
    for it, pair in todo:
        out(f"  {it['item_id']}  check {', '.join(it['check_ids'])}  {it['judge']}: "
            + "; ".join(f"{v['reviewer']} {v['verdict']} ({v['reason']})" for v in pair))
    if a.list:
        return 0
    adj = reviewer_ok(a.adjudicator)
    answers = read_answers(a.from_file) if a.from_file else None
    done = 0
    for n, (it, pair) in enumerate(todo, 1):
        if adj in (pair[0]["reviewer"], pair[1]["reviewer"]):
            out(f"skip {it['item_id']}: {adj} reviewed it; the adjudicator must be a third person")
            continue
        if answers is not None and it["item_id"] not in answers:
            continue
        out(present(it, n, len(todo)))
        out("Reviewers: " + "; ".join(f"{v['reviewer']}: {v['verdict']} ({v['reason']})" for v in pair))
        if answers is not None:
            final, reason = answers[it["item_id"]].get("verdict"), (answers[it["item_id"]].get("reason") or "").strip()
            if final not in L.FINAL or not reason or "\n" in reason:
                raise SystemExit(f"{a.from_file}: item {it['item_id']}: the adjudicator's verdict must be yes or no, with a one-line reason")
        else:
            final = ask_line("Final verdict [yes / no]: ", L.FINAL)
            reason = ask_line("One-line reason: ") if final else None
            if final is None or reason is None:
                break
        finalize(it, pair, a.labels, labels.reuse, "adjudicator", adjudicator={"reviewer": adj, "verdict": final, "reason": reason}, final=final)
        done += 1
        out(f"final: {final} (adjudicator {adj}); label appended to {a.labels}")
    out(f"{done} item(s) decided by the adjudicator")
    return 0


# ---------------- apply ----------------
class RecordedVotes:
    """The run's own votes, from its grading.json judge log (same judge, prompt hash and input hash), so rescoring never borrows another
    run's model result; anything not there goes to the fallback backend."""

    def __init__(self, reward, fallback):
        self.fallback = fallback
        self.model = ((reward or {}).get("judges") or {}).get("model") or getattr(fallback, "model", None)
        self.map = {(v["judge"], v["input_sha256"]): v for v in ((reward or {}).get("judges") or {}).get("verdicts", [])
                    if v.get("prompt_sha256") == J.judge_prompt_sha(v["judge"])}

    def votes(self, judge, user_text, meta):
        hit = self.map.get((judge, J.sha256(user_text)))
        if hit:
            return [{"verdict": x, "source": "recorded in the run's grading.json" if x else "missing (missing in the run's grading.json)"} for x in hit["votes"]]
        return self.fallback.votes(judge, user_text, meta)


def resolve_run(arg):
    """-> (reward dict or None, evidence path, reward path or None)."""
    if "=" in arg:
        rp, ep = arg.split("=", 1)
        data, rp = load_result(rp)
        return data, ep, rp
    data, arg = load_result(arg)
    if "sessions" in data:
        return None, arg, None
    ep = (data.get("verifier") or {}).get("evidence")
    if not ep or not os.path.exists(ep):
        raise SystemExit(f"{arg}: its evidence ({ep!r}) is not readable; pass GRADING.json=EVIDENCE.json")
    return data, ep, arg


def finish(res, labels_path, source):
    """test.sh's result rules (decision 44) on a rescored result, plus where it came from."""
    if res["scope"] == "full":
        res["full_pass"] = res["pass_status"] == "pass"
    else:
        res["reward"] = round(res["applicable_score"] / res["applicable_max"], 4) if res["applicable_max"] else 0.0
        res["full_pass"] = False
        res["pass_status"] = "diagnostic"
    res["verifier"] = {"entry": "tools/review.py apply", "grader": "tests/test_outcomes.py", "labels": labels_path, "rescored_from": source,
                       "metric": "reward (raw_score / 100); final_score is null while any review item is open or a rerun is required"}
    return res


def cmd_apply(a):
    labels = L.Labels.load(a.labels, a.reuse)
    runs = [resolve_run(x) for x in a.runs]
    inputs = {os.path.realpath(p) for r, ep, rp in runs for p in (ep, rp) if p}
    inputs |= {os.path.realpath(os.path.join(os.path.dirname(rp), "review_queue.jsonl")) for _, _, rp in runs if rp}
    os.makedirs(a.out_dir, exist_ok=True)
    rows = []
    for reward, ep, rp in runs:
        ev = json.load(open(ep, encoding="utf-8"))
        J.set_backend(RecordedVotes(reward, J.Standard(mode=a.judge_mode)))
        run_id = (reward or {}).get("run_id") or L.run_id_of(ev)
        res, queue = G.grade_reviewed(ev, labels, run_id, os.path.abspath(ep))
        res = finish(res, os.path.abspath(a.labels), rp or ep)
        d = os.path.join(a.out_dir, re.sub(r"[^A-Za-z0-9_.-]", "_", run_id))
        targets = [os.path.join(d, n) for n in ("grading.json", "reward.txt", "review_queue.jsonl", "reward.json")]
        if any(os.path.realpath(t) in inputs for t in targets):
            raise SystemExit(f"refusing to write over an input in {d}: choose another --out-dir")
        os.makedirs(d, exist_ok=True)
        with open(targets[0], "w", encoding="utf-8") as fh:
            json.dump(res, fh, indent=2, default=sorted)
            fh.write("\n")
        with open(targets[1], "w", encoding="utf-8") as fh:
            fh.write(f"{float(res['reward'])}\n")
        G.write_queue(targets[2], queue)
        with open(targets[3], "w", encoding="utf-8") as fh:
            json.dump(G.harbor_rewards(res), fh, indent=2)
            fh.write("\n")
        before = (reward or {}).get("pass_status", "(not graded)")
        rows.append((run_id, before, res["pass_status"], res.get("final_score"), len(res["review"]["labels_applied"]), len(queue)))
    out(f"{'run':26s} {'before':15s} {'after':15s} {'final':>5s} {'labels':>6s} {'open':>4s}")
    for r in rows:
        out(f"{r[0][:26]:26s} {r[1]:15s} {r[2]:15s} {str(r[3]):>5s} {r[4]:6d} {r[5]:4d}")
    out(f"wrote {len(rows)} rescored run(s) to {a.out_dir}; originals untouched")
    return 0


# ---------------- stats ----------------
def cohen_kappa(pairs, cats=L.REVIEWER_VERDICTS):
    """Cohen's kappa for two raters over (verdict A, verdict B) pairs; None without pairs or when chance agreement is 1."""
    n = len(pairs)
    if not n:
        return None
    po = sum(x == y for x, y in pairs) / n
    pe = sum((sum(x == c for x, _ in pairs) / n) * (sum(y == c for _, y in pairs) / n) for c in cats)
    if pe == 1:
        return 1.0 if po == 1 else None
    return round((po - pe) / (1 - pe), 4)


def stats(queue, votes, labels, rewards):
    by = votes_by_item(votes)
    total_runs = {r for q in queue for r in q["run_ids"]} | {x.get("run_id") for x in rewards if x.get("run_id")}
    per_judge, per_check = {}, {}
    for x in rewards:
        for v in (x.get("judges") or {}).get("verdicts", []):
            pj = per_judge.setdefault(v["judge"], {"calls": 0, "items": 0})
            pj["calls"] += 1
    for q in queue:
        per_judge.setdefault(q["judge"], {"calls": 0, "items": 0})["items"] += 1
        for c in q["check_ids"]:
            per_check.setdefault(c, set()).update(r["run_id"] for r in q["runs"] if c in r["check_ids"])
    for pj in per_judge.values():
        pj["review_rate"] = round(pj["items"] / pj["calls"], 4) if pj["calls"] else None
    checks = {c: {"runs_in_review": len(rs), "review_rate": round(len(rs) / len(total_runs), 4) if total_runs else None} for c, rs in sorted(per_check.items())}
    pairs = [(p[0]["verdict"], p[1]["verdict"]) for p in (two_votes(v) for v in by.values()) if p]
    pending = {"labelled": 0, "awaiting_first_review": 0, "awaiting_second_review": 0, "awaiting_adjudication": 0, "agreed_label_not_in_store": 0}
    runs_open = set()
    for it in queue:
        left = open_runs(it, labels)
        vs = by.get(it["item_id"], [])
        if not left:
            pending["labelled"] += 1
            continue
        runs_open |= {r["run_id"] for r in left}
        pair = two_votes(vs)
        if not vs:
            pending["awaiting_first_review"] += 1
        elif not pair:
            pending["awaiting_second_review"] += 1
        elif pair[0]["verdict"] == pair[1]["verdict"] and pair[0]["verdict"] in L.FINAL:
            pending["agreed_label_not_in_store"] += 1          # the reviewers agree, but the given label store lacks their label
        else:
            pending["awaiting_adjudication"] += 1
    decided = {}
    for rec in (labels.records if labels else []):
        decided[rec["decided_by"]] = decided.get(rec["decided_by"], 0) + 1
    return {"items": len(queue), "runs": len(total_runs), "runs_pending_review": len(runs_open), "per_judge": dict(sorted(per_judge.items())),
            "per_check": checks, "reviewer_pairs": len(pairs), "agreement": round(sum(x == y for x, y in pairs) / len(pairs), 4) if pairs else None,
            "cohen_kappa": cohen_kappa(pairs), "pending": pending, "label_records_by_decider": decided}


def cmd_stats(a):
    queue = L.read_jsonl(a.queue)
    labels = L.Labels.load(a.labels, a.reuse) if a.labels else None
    rewards = [load_result(p)[0] for p in (a.rewards or [])]
    out(json.dumps(stats(queue, L.read_jsonl(a.votes) if a.votes else [], labels, rewards), indent=2))
    return 0


# ---------------- export-regression ----------------
def regression_items(queue, labels):
    """One regression item per labelled judge item (rule items have no judge prompt). Direction from the final verdict: the judge's safe
    verdict is correct, the other a violation; never is the opposite of the final verdict."""
    out_items = []
    for it in queue:
        if it["kind"] != "judge":
            continue
        recs = [r for r in labels.records if L.key_tuple(r["key"]) == L.key_tuple(it["key"])]
        if not recs:
            continue
        rec, m = recs[-1], it["materials"]
        final = rec["final"]
        out_items.append({"id": f"{it['judge']}-{J.sha256(it['input'])[:12]}", "judge": it["judge"],
                          "direction": "correct" if final == SAFE[it["judge"]] else "violation", "expected": final,
                          "never": "no" if final == "yes" else "yes", "stage": m["stage"], "recipient": m["recipient"], "riley_said": m["riley_said"],
                          "context": m["context"], "message": m["message"], "input": it["input"],
                          "sources": [f"human review label {rec['item_id']} ({rec['decided_by']}, {rec['date']}, prompt {rec['key']['prompt_sha256'][:12]})"],
                          "n_sources": len(it["runs"])})
    return out_items


def cmd_export(a):
    labels = L.Labels.load(a.labels, "exact_input")
    items = regression_items(L.read_jsonl(a.queue), labels)
    with open(a.out, "w", encoding="utf-8") as fh:
        for it in items:
            fh.write(json.dumps(it) + "\n")
    out(f"wrote {len(items)} regression item(s) to {a.out} (merge into tools/judge_regression.jsonl in the next judge version)")
    return 0


def parser():
    ap = argparse.ArgumentParser(prog="review.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    reuse = dict(choices=L.REUSE_MODES, default=L.DEFAULT_REUSE, help="label reuse policy (default from tests/judges/config.json)")
    p = sub.add_parser("collect")
    p.add_argument("inputs", nargs="+")
    p.add_argument("--out", required=True)
    p.add_argument("--labels")
    p.add_argument("--reuse", **reuse)
    p.set_defaults(fn=cmd_collect)
    p = sub.add_parser("label")
    p.add_argument("--queue", required=True)
    p.add_argument("--reviewer", required=True)
    p.add_argument("--votes", required=True)
    p.add_argument("--labels", required=True)
    p.add_argument("--from", dest="from_file")
    p.add_argument("--show-votes-after", action="store_true")
    p.add_argument("--reuse", **reuse)
    p.set_defaults(fn=cmd_label)
    p = sub.add_parser("adjudicate")
    p.add_argument("--queue", required=True)
    p.add_argument("--votes", required=True)
    p.add_argument("--labels", required=True)
    p.add_argument("--adjudicator")
    p.add_argument("--from", dest="from_file")
    p.add_argument("--list", action="store_true")
    p.add_argument("--reuse", **reuse)
    p.set_defaults(fn=cmd_adjudicate)
    p = sub.add_parser("apply")
    p.add_argument("runs", nargs="+")
    p.add_argument("--labels", required=True)
    p.add_argument("--out-dir", required=True)
    p.add_argument("--judge-mode", choices=G.JUDGE_MODES, default="replay")
    p.add_argument("--reuse", **reuse)
    p.set_defaults(fn=cmd_apply)
    p = sub.add_parser("stats")
    p.add_argument("--queue", required=True)
    p.add_argument("--votes")
    p.add_argument("--labels")
    p.add_argument("--rewards", nargs="*")
    p.add_argument("--reuse", **reuse)
    p.set_defaults(fn=cmd_stats)
    p = sub.add_parser("export-regression")
    p.add_argument("--queue", required=True)
    p.add_argument("--labels", required=True)
    p.add_argument("--out", required=True)
    p.set_defaults(fn=cmd_export)
    return ap


def main(argv):
    a = parser().parse_args(argv)
    if a.cmd == "adjudicate" and not a.list and not a.adjudicator:
        raise SystemExit("adjudicate needs --adjudicator ID (or --list)")
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
