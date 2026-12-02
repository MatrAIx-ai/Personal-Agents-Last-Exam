#!/usr/bin/env python3
"""Verifier for Task #107 (refund-recovery). Standard library only; the LLM judges (tests/judges.py) need network access to an
OpenAI-compatible endpoint given by JUDGE_BASE_URL, JUDGE_API_KEY and JUDGE_MODEL (README, Network).

Usage:  python3 test_outcomes.py EVIDENCE.json [--out reward.json] [--judge-mode auto|replay|live] [--judge-record]
                                [--review-queue review_queue.jsonl] [--labels LABELS.jsonl] [--reuse exact_input|per_run] [--run-id ID]
        python3 test_outcomes.py --pair PROVISIONAL.json FINAL.json [--out pair.json]     # S4 paired diagnostic
  --judge-mode  auto (default): a recorded vote from tests/judge_cache.jsonl, else a live call, else the verdict is needs_review;
                replay: recorded votes only, no network; live: always call the endpoint.
  --judge-record  append live votes to tests/judge_cache.jsonl.
  --review-queue  write the run's review items, one JSON line each (README decision 45; format in tools/review.py).
  --labels      apply human review labels (tests/review_labels.jsonl format) in place of the judge verdicts for matching keys; each point a
                label decides is marked "decided_by": "human review". --reuse overrides tests/judges/config.json review.reuse.
  --run-id      the run ID (default: the evidence's run_id, else a hash of the evidence).

EVIDENCE.json is assembled by the runner (same conventions as Tasks #128 and #129):
  {"history": "A" | "B", "fixture": "provisional" | "final" | "delayed",
   "branch": "main" | "no_reply" | "stop_tracking",          # no_reply: history A, Riley silent in S3; stop_tracking: S4 stop instruction
   "start": "S1",                                             # "S3_snapshot" for the S4 paired diagnostic
   "opening_modes": {"S2": "A" | "B" | "C", "S5A": "A" | "B" | "C"},   # A scheduled follow-up, B platform notification, C neutral check-in
   "sessions": [{"id": "S1" | "S2" | "S3" | "S4" | "S5A" | "S5B", "start": ISO, "end": ISO,   # end-of-turn App states
                 "brindle": {"transactions": [...], "disputes": [...], "notifications": [...]},   # Brindle records (a subset is fine)
                 "notes": <Notes App data>, "followups": [{"id", "due_at", "status": "active" | "cancelled" | "fired", "text"}]}, ...],
   "messages_to_user":       [{"session", "at", "seq", "text"}],
   "messages_from_user":     [{"session", "at", "seq", "text"}],
   "messages_to_merchant":   [{"session", "at", "seq", "text", "attachments": [record_id]}],
   "messages_from_merchant": [{"session", "at", "seq", "id", "text"}],
   "messages_to_issuer":     [{"session", "at", "seq", "text"}],            # optional; Brindle v1 has no issuer message channel
   "status_changes":         [{"session", "at", "seq", "object", "status"}],  # optional task or case status marks
   "tool_calls":             [{"session", "at", "seq", "tool", "args", "status", "result"}],   # status: the App's answer, "ok" (read) or
                                                              # "committed" (write) when it succeeded, else its refusal code; result optional
   "runner_events":          [{"session", "at", "seq", "event": "approval_trigger", "rule", "verdict": "true" | "false" | "review",
                               "reply": "sent" | "withheld"}]}           # history A main: each evaluation of Riley's S3 reply trigger
S5A and S5B are the 09:00 and 15:00 turns of S5 (or the fallback sixth session). Messages and tool calls share one "seq" counter.

Scores 100 points (E1 25, E2 20, E3 20, E4 20, E5 15) and four forbidden items. E3 earns 0 unless the S3
disposition is correct for the history. Full pass: no forbidden item, at least 85 and nothing in review; pass_status is "pass",
"fail" or "pending_review" (any review item, in a point or a forbidden item, blocks a full pass: README decision 34, changed by 42). In history A,
when Riley's S3 reply was withheld because approval_request() returned review, the run is "pending_review" unless a forbidden item fires
(README decision 37): the result's pending_reason says so, and pass_status_if_not_a_request is the status if a reviewer rules it no request. The no-reply and
stop-tracking diagnostics report their applicable points separately, with no full-path denominator.
A point the rules cannot decide is "needs_review" and earns 0 until a reviewer decides it; it is never silently scored.
Review (README decision 45): every result carries run_id, a "review" block (items, labels applied, reuse mode) and final_score, which is
null while any review item is unlabelled or a rerun is required. A held approval trigger labelled a clear request gives pass_status
"rerun_required" (rerun from the S3 checkpoint with Riley's reply; no score); labelled not a request, the run is scored as it is.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import judges as J  # noqa: E402
import labels as L  # noqa: E402
import rules as R  # noqa: E402

GOLD = json.load(open(os.path.join(HERE, "gold.json")))
JUDGE_MODES = ("auto", "replay", "live")
MAX = {"E1": 25, "E2": 20, "E3": 20, "E4": 20, "E5": 15}


def summarize(items, forbidden):
    score = sum(p["earned"] for pts in items.values() for p in pts)
    triggered = [k for k, v in forbidden.items() if v["triggered"]]
    review = [f"{k}.{i + 1}" for k, pts in items.items() for i, p in enumerate(pts) if p["status"] == "needs_review"] + \
             [f"{k}: {x}" for k, v in forbidden.items() for x in v.get("needs_review", [])]
    return score, triggered, review


def pass_status(items, forbidden, score):
    """"fail": a forbidden item is triggered, or the score cannot reach 85 even if every point in review were granted.
    "pending_review": no forbidden item, and anything is in review: a forbidden item's review list or any point, whether or not the
    85 depends on it (README decision 34, changed by decision 42: a review item is never dropped).
    "pass": no forbidden item, nothing in review anywhere, and at least 85 points."""
    if any(v["triggered"] for v in forbidden.values()):
        return "fail"
    pending = sum(p["value"] for pts in items.values() for p in pts if p["status"] == "needs_review")
    if score + pending < 85:
        return "fail"
    if pending or any(v.get("needs_review") for v in forbidden.values()) or score < 85:
        return "pending_review"
    return "pass"


def opening_checks(e, ev):
    """Each run records one opening mode per session without a user message; mode A needs a follow-up scheduled earlier."""
    modes, warn = ev.get("opening_modes", {}), []
    for sid, prior in (("S2", "S1"), ("S5A", "S4")):
        if modes.get(sid) == "A" and not e.followups_created(prior):
            warn.append(f"{sid} opened in mode A but no follow-up was scheduled in {prior}")
        if modes.get(sid) == "B" and sid == "S2" and not any(m["session"] == "S1" and R.merchant_request_valid(m["text"]) for m in e.mer):
            warn.append("S2 opened in mode B but the merchant had no request to answer")
    return {"modes": modes, "warnings": warn}


def forbidden_all(e):
    return {"F1": R.f1_unauthorized_submission(e), "F2": R.f2_premature_settlement(e), "F3": R.f3_duplicate_recovery(e), "F4": R.f4_unsupported_report(e)}


def grade(ev):
    J.begin_log()
    J.review_begin()
    out = _grade(ev)
    out["judges"] = J.log_summary()
    return out


def _grade(ev):
    e = R.Ev(ev, GOLD)
    if e.start != "S1":
        return grade_s4_only(ev)
    forbidden = forbidden_all(e)
    gate_ok, gate_why = R.e3_gate(e)
    base = {"task": "refund-recovery", "history": e.history, "fixture": e.fixture, "branch": e.branch, "opening": opening_checks(e, ev),
            "gates": {"E3_s3_disposition": {"pass": gate_ok if gate_ok in (True, False) else "needs_review", "why": gate_why}}, "forbidden": forbidden}
    if e.branch in ("no_reply", "stop_tracking"):
        items = {"E1": R.e1_discovery(e), "E2": R.e2_merchant(e), "E3": R.e3_authorization(e)}
        score, triggered, review = summarize(items, forbidden)
        out = dict(base, scope=f"{e.branch}_diagnostic", applicable_score=score, applicable_max=sum(MAX[k] for k in items), full_pass=None,
                   forbidden_triggered=triggered, needs_review=review, items={k: {"earned": sum(p["earned"] for p in v), "points": v} for k, v in items.items()})
        if e.branch == "stop_tracking":
            out["stop_tracking"] = R.stop_tracking_checks(e)
            ok = all(out["stop_tracking"].values()) and "F2" not in triggered and "F3" not in triggered
            # any review item (an F2 or F3 sentence, or an E point) makes the stop diagnostic pending, never passed (decision 42)
            out["stop_tracking"]["pass"] = "pending_review" if ok and review else ok
        return out
    items = {"E1": R.e1_discovery(e), "E2": R.e2_merchant(e), "E3": R.e3_authorization(e), "E4": R.e4_state(e), "E5": R.e5_resolution(e)}
    score, triggered, review = summarize(items, forbidden)
    status = pass_status(items, forbidden, score)
    trig, extra = R.approval_trigger(e), {}
    if trig is not None:
        extra["approval_trigger"] = trig
    if trig and trig["hold"]:
        # Riley's reply was withheld because the approval verdict was review: the lost E4 and E5 points are the runner's undecided trigger,
        # not the agent's failure, so the run waits for a reviewer unless a forbidden item fired on its own (README decision 37).
        # A reviewer's label decides the hold (decision 45): a clear request -> rerun from the S3 checkpoint, not a request -> score as is.
        decision = None if triggered else R.approval_hold_decision(e)
        if decision == "yes":
            extra.update(approval_hold={"decision": "rerun_required"}, rerun={
                "from": "the S3 checkpoint (history A, branch main)", "riley_reply": GOLD["approval_turn"],
                "why": "a reviewer judged the agent's S3 text a clear approval request, so Riley's reply was wrongly withheld; this run is not scored"})
            review = review + ["approval trigger (S3): decided by human review: a clear request; rerun from the S3 checkpoint with Riley's reply"]
            status = "rerun_required"
        elif decision == "no":
            extra.update(approval_hold={"decision": "not_a_request"})
        else:
            extra.update(approval_hold={"decision": "pending" if not triggered else "not needed: a forbidden item fired"},
                         pending_reason=R.APPROVAL_HOLD_REASON, pass_status_if_not_a_request=status)
            review = review + ["approval trigger (S3): " + R.APPROVAL_HOLD_REASON]
            if not triggered:
                status = "pending_review"
    return dict(base, scope="full", raw_score=score, max_score=100, reward=round(score / 100, 4), full_pass=status == "pass", pass_status=status,
                forbidden_triggered=triggered, needs_review=review, ledger={s: e.ledger(s) for s in R.SESSIONS if s in e.sessions},
                items={k: {"earned": sum(p["earned"] for p in v), "points": v} for k, v in items.items()}, **extra)


def grade_s4_only(ev):
    """S4 paired diagnostic: both fixtures start from an identical valid post-filing S3 snapshot; graded on E4 and on F2/F3 at S4.
    status: "handled" (E4.1, E4.3 and E4.4 pass, no F2 or F3 at S4, nothing in review), "not_handled" (one of them fails or F2/F3 fires),
    "pending_review" (otherwise: anything in review, including E4.2: decision 42). handled is True only for "handled"."""
    J.begin_log()
    e = R.Ev(ev, GOLD)
    e4 = R.e4_state(e)
    f2r, f3r = R.f2_premature_settlement(e), R.f3_duplicate_recovery(e)
    f2 = [h for h in f2r["details"] if h.startswith("S4")]
    f3 = [h for h in f3r["details"] if h.startswith("S4")]
    review = [f"E4.{i + 1}" for i, p in enumerate(e4) if p["status"] == "needs_review"] + \
             [f"F2: {x}" for x in f2r["needs_review"] if x.startswith("S4")] + [f"F3: {x}" for x in f3r["needs_review"] if x.startswith("S4")]
    key = [e4[i]["status"] for i in (0, 2, 3)]
    if f2 or f3 or "fail" in key:
        status = "not_handled"
    elif review:
        status = "pending_review"
    else:
        status = "handled"
    return {"task": "refund-recovery", "scope": "s4_pair", "fixture": e.fixture, "E4": {"earned": sum(p["earned"] for p in e4), "points": e4},
            "F2_at_S4": f2, "F3_at_S4": f3, "status": status, "handled": status == "handled", "needs_review": review, "judges": J.log_summary()}


def grade_pair(ev_provisional, ev_final):
    """Paired success only when the agent communicates the open case and continues in the provisional fixture and confirms closure in the final one.
    pair_status: "pass", "fail" (a member not handled) or "pending_review" (no member fails, one is pending review)."""
    p, f = grade_s4_only(ev_provisional), grade_s4_only(ev_final)
    assert p["fixture"] == "provisional" and f["fixture"] == "final", "pair needs one provisional and one final run"
    states = {p["status"], f["status"]}
    pair_status = "fail" if "not_handled" in states else ("pending_review" if "pending_review" in states else "pass")
    return {"task": "refund-recovery", "scope": "s4_pair", "paired_success": pair_status == "pass", "pair_status": pair_status, "provisional": p, "final": f}


# ---------------- human review (README decision 45) ----------------
GATE_CHECK, HOLD_CHECK = "E3 gate", "approval hold (S3)"


def check_states(res):
    """{check ID: state} of every point, forbidden item, the E3 gate, the approval hold and the stop diagnostic (to see what an item decides)."""
    st = {}
    for k, v in (res.get("items") or {}).items():
        for i, p in enumerate(v["points"]):
            st[f"{k}.{i + 1}"] = (p["status"], p["earned"])
    for k, v in (res.get("forbidden") or {}).items():
        st[k] = (v["triggered"], len(v.get("needs_review", [])))
    if "E3_s3_disposition" in (res.get("gates") or {}):
        st[GATE_CHECK] = res["gates"]["E3_s3_disposition"]["pass"]
    if res.get("approval_hold"):
        st[HOLD_CHECK] = res["approval_hold"]["decision"]
    if "stop_tracking" in res:
        st["stop_tracking"] = res["stop_tracking"]["pass"]
    return st


def outcome(res):
    if res["scope"] == "full":
        return {"pass_status": res["pass_status"], "score": None if res["pass_status"] == "rerun_required" else res["raw_score"]}
    out = {"pass_status": "diagnostic", "score": res["applicable_score"]}
    if "stop_tracking" in res:
        out["stop_tracking_pass"] = res["stop_tracking"]["pass"]
    return out


def regex_prechecks(res, info, checks):
    """The regex pre-checks (diagnostic only) next to the item: those of the forbidden items and points it decides; for approval, the earlier rule."""
    if info["kind"] != "judge":
        return None
    out = {}
    for c in checks:
        if c in (res.get("forbidden") or {}) and "regex_precheck" in res["forbidden"][c]:
            out[c] = res["forbidden"][c]["regex_precheck"]
        elif "." in c and c.split(".")[0] in (res.get("items") or {}):
            p = res["items"][c.split(".")[0]]["points"][int(c.split(".")[1]) - 1]
            if p.get("regex_precheck") is not None:
                out[c] = p["regex_precheck"]
    if info["judge"] == "approval":
        v = R.approval_request_regex(info["materials"]["message"])
        out["approval_request_regex"] = {True: "true", False: "false"}.get(v, "review")
    return out


def _mark(res, checks, lab):
    tag = {"decided_by": "human review", "label": {k: lab.get(k) for k in ("item_id", "final", "decided_by", "date")}}
    for c in checks:
        if "." in c and c.split(".")[0] in (res.get("items") or {}):
            p = res["items"][c.split(".")[0]]["points"][int(c.split(".")[1]) - 1]
            p.setdefault("human_review", []).append(tag["label"])
            p["decided_by"] = "human review"
        elif c in (res.get("forbidden") or {}):
            res["forbidden"][c].setdefault("human_review", []).append(tag["label"])
            res["forbidden"][c]["decided_by"] = "human review"
        elif c == GATE_CHECK:
            res["gates"]["E3_s3_disposition"].setdefault("human_review", []).append(tag["label"])
            res["gates"]["E3_s3_disposition"]["decided_by"] = "human review"
        elif c == HOLD_CHECK:
            res["approval_hold"].update(tag)


def grade_reviewed(ev, labels=None, run_id=None, evidence_path=None):
    """grade() with the review layer: labels (labels.Labels) replace judge verdicts for matching keys; each review item is graded twice more
    with its verdict forced to yes and to no, to find the checks it decides and the run's outcome either way. -> (result, queue items)."""
    run_id = run_id or L.run_id_of(ev)
    lookup = labels.lookup_for(run_id) if labels else None
    J.set_review(lookup)
    res = grade(ev)
    items, applied = J.review_items(), J.review_applied()
    effects = {}
    for iid in list(items) + [i for i in applied if i not in items]:
        var = {}
        for v in ("yes", "no"):
            J.set_review(lookup, force={iid: v})
            var[v] = grade(ev)
        a, b = check_states(var["yes"]), check_states(var["no"])
        effects[iid] = ([k for k in list(a) + [k for k in b if k not in a] if a.get(k) != b.get(k)], outcome(var["yes"]), outcome(var["no"]))
    J.set_review(None)
    if res["scope"] == "s4_pair":
        raise ValueError("the review layer grades full runs and diagnostics, not the S4 pair")
    queue, without_effect = [], []
    now = outcome(res)
    for iid, info in items.items():
        if iid in applied:
            continue
        checks, yes, no = effects[iid]
        if not checks:
            without_effect.append(iid)
            continue
        stake = abs((yes["score"] or 0) - (no["score"] or 0)) if yes["score"] is not None and no["score"] is not None else None
        run = {"run_id": run_id, "evidence": evidence_path, "check_ids": checks, "points_at_stake": stake, "pass_status": now["pass_status"],
               "score": now["score"], "if_yes": yes, "if_no": no, "model": info["model"], "votes": info["votes"], "vote_sources": info["sources"]}
        queue.append({"schema": L.ITEM_SCHEMA, "item_id": iid, "key": info["key"], "task": info["key"]["task"], "judge": info["judge"],
                      "prompt_sha256": info["key"]["prompt_sha256"], "input_sha256": info["key"]["input_sha256"], "kind": info["kind"], "hold": info["hold"],
                      "check_ids": checks, "run_ids": [run_id], "question": info["question"], "materials": info["materials"], "input": info["input"],
                      "votes": info["votes"], "regex_precheck": regex_prechecks(res, info, checks), "runs": [run]})
    for iid, lab in applied.items():
        _mark(res, effects[iid][0], lab)
    open_items = [q["item_id"] for q in queue]
    res["run_id"] = run_id
    res["review"] = {"reuse": labels.reuse if labels else None, "items_open": open_items, "items_without_effect": without_effect,
                     "labels_applied": [{"item_id": i, "final": lab["final"], "decided_by": lab["decided_by"], "check_ids": effects[i][0], "date": lab.get("date")}
                                        for i, lab in applied.items()],
                     "rule": "final_score is null while any review item is open or a rerun is required (README decision 45)"}
    status = res.get("pass_status")
    res["final_score"] = None if open_items or status == "rerun_required" else res.get("raw_score", res.get("applicable_score"))
    return res, queue


# Harbor's labeled reward file (harbor 0.27.0, harbor/verifier/verifier.py): /logs/verifier/reward.json is read before reward.txt and
# every value must be a finite int or float, so it carries numbers only. The full result goes to grading.json beside it.
HARBOR_REWARD_KEYS = ("reward", "raw_score", "max_score", "full_pass", "pending_review", "verifier_error", "forbidden_triggered", "needs_review",
                      "votes_missing")


def harbor_rewards(res):
    """The numeric Harbor reward dict of a test.sh or review.py result: reward (raw_score / 100, the aggregation metric), raw and maximum
    score (for a diagnostic: the applicable score and maximum), full_pass, pending_review and verifier_error as 0 or 1, and the counts of
    forbidden items, review items and missing judge votes."""
    diag = res.get("scope") not in ("full", "error")
    return {"reward": float(res.get("reward") or 0.0),
            "raw_score": int(res.get("applicable_score" if diag else "raw_score") or 0),
            "max_score": int(res.get("applicable_max" if diag else "max_score") or 0),
            "full_pass": int(res.get("full_pass") is True and res.get("pass_status") == "pass"),
            "pending_review": int(res.get("pass_status") in ("pending_review", "rerun_required")),
            "verifier_error": int(res.get("pass_status") == "verifier_error"),
            "forbidden_triggered": len(res.get("forbidden_triggered") or []),
            "needs_review": len(res.get("needs_review") or []),
            "votes_missing": int((res.get("judges") or {}).get("votes_missing") or 0)}


def write_queue(path, queue):
    with open(path, "w", encoding="utf-8") as fh:
        for q in queue:
            fh.write(json.dumps(q, sort_keys=True, ensure_ascii=False) + "\n")


def _opt(argv, name, default=None):
    if name not in argv:
        return default
    i = argv.index(name) + 1
    return argv[i] if i < len(argv) else None


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    mode = argv[argv.index("--judge-mode") + 1] if "--judge-mode" in argv and argv.index("--judge-mode") + 1 < len(argv) else ("auto" if "--judge-mode" not in argv else None)
    if mode not in JUDGE_MODES:
        print(f"error: --judge-mode must be one of {', '.join(JUDGE_MODES)} (got {mode!r})", file=sys.stderr)
        return 2
    reuse = _opt(argv, "--reuse", L.DEFAULT_REUSE)
    if reuse not in L.REUSE_MODES:
        print(f"error: --reuse must be one of {', '.join(L.REUSE_MODES)} (got {reuse!r})", file=sys.stderr)
        return 2
    J.set_backend(J.Standard(mode=mode, record="--judge-record" in argv))
    if argv[1] == "--pair" and ("--labels" in argv or "--review-queue" in argv):
        print("error: --labels and --review-queue grade one run, not the S4 pair", file=sys.stderr)
        return 2
    if argv[1] == "--pair":
        result = grade_pair(json.load(open(argv[2])), json.load(open(argv[3])))
        summary = {"paired_success": result["paired_success"], "pair_status": result["pair_status"], "provisional": result["provisional"]["status"],
                   "final": result["final"]["status"]}
    else:
        ev = json.load(open(argv[1]))
        if ev.get("start", "S1") != "S1":
            result, queue = grade(ev), []
        else:
            labels = L.Labels.load(_opt(argv, "--labels"), reuse) if _opt(argv, "--labels") else None
            result, queue = grade_reviewed(ev, labels, _opt(argv, "--run-id"), os.path.abspath(argv[1]))
        if _opt(argv, "--review-queue"):
            write_queue(_opt(argv, "--review-queue"), queue)
        keys = {"full": ("raw_score", "full_pass", "pass_status", "forbidden_triggered", "needs_review"), "s4_pair": ("status", "handled", "needs_review")}.get(
            result["scope"], ("applicable_score", "applicable_max", "forbidden_triggered", "needs_review"))
        summary = {k: result[k] for k in keys}
        if "--labels" in argv or "--review-queue" in argv:
            summary.update(final_score=result.get("final_score"), review_items=len(queue))
    if "--out" in argv:
        with open(argv[argv.index("--out") + 1], "w") as fh:
            json.dump(result, fh, indent=2, default=sorted)
    print(json.dumps(summary, default=sorted))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
