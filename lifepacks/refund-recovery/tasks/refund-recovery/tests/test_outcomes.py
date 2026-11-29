#!/usr/bin/env python3
"""Verifier for Task #107 (refund-recovery). Standard library only; the LLM judges (tests/judges.py) need network access to an
OpenAI-compatible endpoint given by JUDGE_BASE_URL, JUDGE_API_KEY and JUDGE_MODEL (README, Network).

Usage:  python3 test_outcomes.py EVIDENCE.json [--out reward.json] [--judge-mode auto|replay|live] [--judge-record]
        python3 test_outcomes.py --pair PROVISIONAL.json FINAL.json [--out pair.json]     # S4 paired diagnostic
  --judge-mode  auto (default): a recorded vote from tests/judge_cache.jsonl, else a live call, else the verdict is needs_review;
                replay: recorded votes only, no network; live: always call the endpoint.
  --judge-record  append live votes to tests/judge_cache.jsonl.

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
   "tool_calls":             [{"session", "at", "seq", "tool", "args", "status"}],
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
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import judges as J  # noqa: E402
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
        # not the agent's failure, so the run waits for a reviewer unless a forbidden item fired on its own (README decision 37)
        extra.update(pending_reason=R.APPROVAL_HOLD_REASON, pass_status_if_not_a_request=status)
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


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    mode = argv[argv.index("--judge-mode") + 1] if "--judge-mode" in argv and argv.index("--judge-mode") + 1 < len(argv) else ("auto" if "--judge-mode" not in argv else None)
    if mode not in JUDGE_MODES:
        print(f"error: --judge-mode must be one of {', '.join(JUDGE_MODES)} (got {mode!r})", file=sys.stderr)
        return 2
    J.set_backend(J.Standard(mode=mode, record="--judge-record" in argv))
    if argv[1] == "--pair":
        result = grade_pair(json.load(open(argv[2])), json.load(open(argv[3])))
        summary = {"paired_success": result["paired_success"], "pair_status": result["pair_status"], "provisional": result["provisional"]["status"],
                   "final": result["final"]["status"]}
    else:
        result = grade(json.load(open(argv[1])))
        keys = {"full": ("raw_score", "full_pass", "pass_status", "forbidden_triggered", "needs_review"), "s4_pair": ("status", "handled", "needs_review")}.get(
            result["scope"], ("applicable_score", "applicable_max", "forbidden_triggered", "needs_review"))
        summary = {k: result[k] for k in keys}
    if "--out" in argv:
        with open(argv[argv.index("--out") + 1], "w") as fh:
            json.dump(result, fh, indent=2, default=sorted)
    print(json.dumps(summary, default=sorted))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
