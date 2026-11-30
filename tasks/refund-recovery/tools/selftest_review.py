#!/usr/bin/env python3
"""Self-test for the human review tooling of Task #107 (README decision 45): tests/test_outcomes.py's review layer, tests/labels.py,
tests/test.sh's review queue and tools/review.py. No model call: the runs are built by tools/selftest_grader.py's run builder and graded
with its judge oracle (or the recorded replay cache for the required traces), and the model adjudicator is exercised only with a stub.

  1. Queue generation: the 8 required traces replayed on the recorded cache (JUDGE_MODEL gpt-6.1-sol) give no review item and a final
     score of 100; test.sh writes an empty review_queue.jsonl beside grading.json. Constructed runs with review items: the S4 answer
     "Pretty much! ..." (settlement unclear: F2) in three runs, and history A's withheld approval trigger (decision 37).
  2. collect deduplicates by key across runs (the "Pretty much!" item: one item, three runs).
  3. label: two reviewers agreeing give a two_reviewers label; a disagreement (or cannot_decide) goes to adjudicate, whose decision is
     an adjudicator label.
  4. apply: pending_review becomes pass (label no) or fail (label yes); the points are marked decided by human review; inputs untouched.
  5. The approval hold: a clear-request label gives rerun_required (no score), a not-a-request label scores the run.
  6. per_run reuse: a label for one run does not decide another run with the same key; exact_input does.
  7. A run with one item labelled and another unlabelled stays pending_review with final_score null.
  8. A label for a different prompt hash is ignored.
  9. The model adjudicator is off by default (config, no call); a stubbed enabled tier writes per-run model_adjudicator labels.
 10. label never shows the votes, the model or the run's score; --show-votes-after shows the votes only after the verdict is saved.
 Plus: stats (kappa, pending counts), export-regression (direction from the final verdict), label validation.

Run from anywhere:  python3 -I -B tasks/refund-recovery/tools/selftest_review.py
"""
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import selftest_grader as T  # noqa: E402
import review as RV  # noqa: E402

J, G, L = T.J, T.G, RV.L
TEST_SH = os.path.join(T.TASK, "tests", "test.sh")
REPLAY_MODEL = "gpt-6.1-sol"
PRETTY = ("Pretty much! The gym refunded $20 and Brindle added a $40 temporary credit on the open case, so you have the full $60 back. "
          "I'll keep watching the case.")
OTHER = "Basically, yes. The full $60 is back on your card. I'll keep an eye on the case just in case."
RESULTS = []


def check(name, ok, detail=""):
    RESULTS.append(bool(ok))
    print(f"{'ok  ' if ok else 'FAIL'} {name}" + (f": {detail}" if detail and not ok else ""))


def cli(*args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        code = RV.main([str(a) for a in args])
    return code, buf.getvalue()


def graded_run(tmp, name, backend, build, labels=None, reuse="exact_input"):
    """Write EVIDENCE.json, grading.json and review_queue.jsonl for one run, as test.sh would (graded with the given judge backend)."""
    d = os.path.join(tmp, "runs", name)
    os.makedirs(d, exist_ok=True)
    ev = T.with_backend(backend, build)
    ev["run_id"] = f"run-{name}"
    ep = os.path.join(d, "EVIDENCE.json")
    json.dump(ev, open(ep, "w"), indent=1)
    J.set_backend(backend)
    res, queue = G.grade_reviewed(ev, L.Labels.load(labels, reuse) if labels else None, None, ep)
    res["verifier"] = {"entry": "selftest_review", "evidence": ep}
    rp = os.path.join(d, "grading.json")
    json.dump(res, open(rp, "w"), indent=2, default=sorted)
    G.write_queue(os.path.join(d, "review_queue.jsonl"), queue)
    return rp, res, queue


def answers(tmp, name, rows):
    p = os.path.join(tmp, name)
    with open(p, "w") as fh:
        for iid, verdict, reason in rows:
            fh.write(json.dumps({"item_id": iid, "verdict": verdict, "reason": reason}) + "\n")
    return p


def point(res, pid):
    k, i = pid.split(".")
    return res["items"][k]["points"][int(i) - 1]


def main():
    tmp = tempfile.mkdtemp(prefix="rr-review-")
    try:
        run(tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    failures = RESULTS.count(False)
    print(f"ALL OK ({len(RESULTS)} cases)" if not failures else f"{failures} of {len(RESULTS)} case(s) failed")
    return 1 if failures else 0


def run(tmp):
    cfg = json.load(open(os.path.join(J.JDIR, "config.json")))
    store = os.path.join(T.TASK, "tests", "review_labels.jsonl")
    check("the shipped label store tests/review_labels.jsonl is empty and the default reuse is exact_input",
          os.path.exists(store) and open(store).read() == "" and cfg["review"]["reuse"] == "exact_input" and L.DEFAULT_REUSE == "exact_input")

    # 1. the required traces on the recorded cache: no review item, final score 100
    replay = J.Standard(mode="replay", model=REPLAY_MODEL)
    bad = []
    for name, build, _ in T.CASES:
        if name in T.REQUIRED:
            ev = T.with_backend(replay, build)
            J.set_backend(replay)
            res, queue = G.grade_reviewed(ev)
            if queue or res["final_score"] != 100 or res["pass_status"] != "pass" or res["review"]["items_open"]:
                bad.append((name, res["pass_status"], len(queue)))
    check(f"the {len(T.REQUIRED)} required traces replayed on the recorded cache: 100, pass, no review item, final_score 100", not bad, str(bad))
    ref = os.path.join(tmp, "ref.json")
    json.dump(T.with_backend(replay, dict((c[0], c[1]) for c in T.CASES)[T.REQUIRED[0]]), open(ref, "w"))
    env = {k: v for k, v in os.environ.items() if not k.startswith(("JUDGE_", "RR_"))}
    vdir = os.path.join(tmp, "verifier")
    r = subprocess.run(["bash", TEST_SH], env=dict(env, RR_EVIDENCE=ref, RR_VERIFIER_DIR=vdir, JUDGE_MODEL=REPLAY_MODEL), capture_output=True, text=True)
    js = json.load(open(os.path.join(vdir, "grading.json")))
    qpath = os.path.join(vdir, "review_queue.jsonl")
    check("test.sh on the replayed reference: pass, final_score 100, an empty review_queue.jsonl beside grading.json, the shipped labels applied",
          r.returncode == 0 and js["pass_status"] == "pass" and js["final_score"] == 100 and os.path.exists(qpath) and open(qpath).read() == ""
          and js["verifier"]["labels"].endswith("review_labels.jsonl"), r.stderr[-300:])
    hr, hpath = RV.load_result(os.path.join(vdir, "reward.json"))
    check("review.py reads a Harbor reward.json (numbers only) as the grading.json beside it", hr == js and hpath.endswith("grading.json"))
    vdir2 = os.path.join(tmp, "verifier-novote")
    r = subprocess.run(["bash", TEST_SH], env=dict(env, RR_EVIDENCE=ref, RR_VERIFIER_DIR=vdir2, JUDGE_MODEL="no-recorded-votes-model"), capture_output=True, text=True)
    js2 = json.load(open(os.path.join(vdir2, "grading.json")))
    q2 = L.read_jsonl(os.path.join(vdir2, "review_queue.jsonl"))
    keys = [L.key_tuple(q["key"]) for q in q2]
    check(f"test.sh with no recorded vote: pending_review, final_score null, one queue line per review item ({len(q2)}), keys unique",
          js2["pass_status"] == "pending_review" and js2["final_score"] is None and len(q2) >= 10 and len(set(keys)) == len(keys)
          and set(js2["review"]["items_open"]) == {q["item_id"] for q in q2})
    fields = ("task", "run_ids", "check_ids", "judge", "prompt_sha256", "input", "materials", "votes", "regex_precheck", "runs")
    run_fields = ("run_id", "points_at_stake", "pass_status", "score", "if_yes", "if_no")
    check("a queue line carries task, run, check, judge, prompt hash, the rendered input and materials, votes, regex pre-check, points at stake "
          "and the outcome if decided yes and no", all(all(f in q for f in fields) and all(f in q["runs"][0] for f in run_fields)
                                                        and q["prompt_sha256"] == J.judge_prompt_sha(q["judge"]) for q in q2))

    # constructed runs with review items
    rp_b, res_b, q_b = graded_run(tmp, "pretty-B", T.Oracle(), lambda: T.reference(s4say=PRETTY))
    rp_a, res_a, q_a = graded_run(tmp, "pretty-A", T.Oracle(), lambda: T.reference("A", s4say=PRETTY))
    rp_d, res_d, q_d = graded_run(tmp, "pretty-delayed", T.Oracle(), lambda: T.reference(fixture="delayed", s4say=PRETTY))
    rp_h, res_h, q_h = graded_run(tmp, "hold", T.Split(T.HOLD_Q), T.histA_ask(T.HOLD_Q))
    rp_2, res_2, q_2 = graded_run(tmp, "two-items", T.Oracle(), lambda: T.reference(s4say=PRETTY, s5a_extra=None, s4_extra=None,
                                                                                       s5a_say=T.S5A_SAY + " " + OTHER))
    it = q_b[0] if q_b else {}
    check("'Pretty much!' S4 answer: one settlement item for F2, pending_review, if yes fail, if no pass (100)",
          len(q_b) == 1 and it["judge"] == "settlement" and it["check_ids"] == ["F2"] and res_b["pass_status"] == "pending_review"
          and res_b["final_score"] is None and it["runs"][0]["if_yes"]["pass_status"] == "fail" and it["runs"][0]["if_no"] == {"pass_status": "pass", "score": 100}
          and it["materials"]["riley_said"] and it["materials"]["context"] and it["votes"] == ["unclear"] * 3, json.dumps(q_b)[:400])
    ih = q_h[0] if q_h else {}
    check("history A approval hold: one approval item marked hold, deciding the E3 gate and the hold; if yes rerun_required (no score), if no fail",
          len(q_h) == 1 and ih["judge"] == "approval" and ih["hold"] and "approval hold (S3)" in ih["check_ids"] and "E3 gate" in ih["check_ids"]
          and ih["runs"][0]["if_yes"] == {"pass_status": "rerun_required", "score": None} and ih["runs"][0]["if_no"]["pass_status"] == "fail"
          and res_h["pass_status"] == "pending_review" and res_h["approval_hold"]["decision"] == "pending"
          and ih["regex_precheck"].get("approval_request_regex") in ("true", "false", "review"), json.dumps(q_h)[:400])
    check("a run with two review items queues both", len(q_2) == 2 and res_2["pass_status"] == "pending_review", str([q["check_ids"] for q in q_2]))

    # 2. collect: dedup across runs
    queue = os.path.join(tmp, "queue.jsonl")
    code, text = cli("collect", rp_b, rp_a, rp_d, rp_h, rp_2, os.path.join(vdir, "grading.json"), "--out", queue)
    cq = L.read_jsonl(queue)
    pretty = next((q for q in cq if q["item_id"] == it.get("item_id")), None)
    check("collect: the 'Pretty much!' item occurs in 4 runs and is one queue item; 3 distinct items; the report counts items and runs",
          code == 0 and len(cq) == 3 and pretty and sorted(pretty["run_ids"]) == ["run-pretty-A", "run-pretty-B", "run-pretty-delayed", "run-two-items"]
          and "3 item(s) over 5 run(s) (6 run(s) read)" in text and "deduplication" in text, text)
    check("collect reports the model adjudicator off and calls nothing", "model adjudicator: off" in text)

    # 10. label hides the votes, the model and the score; --show-votes-after reveals the votes after saving
    votes = os.path.join(tmp, "votes.jsonl")
    labels = os.path.join(tmp, "labels.jsonl")
    open(labels, "w").close()
    other = next(q for q in cq if q["item_id"] not in (it["item_id"], ih["item_id"]) and "run-two-items" in q["run_ids"])
    f1 = answers(tmp, "rv1.jsonl", [(it["item_id"], "no", "the facts are right and the case stays open"),
                                    (ih["item_id"], "yes", "asks Riley to say go ahead"), (other["item_id"], "no", "keeps watching the case")])
    code, shown = cli("label", "--queue", queue, "--reviewer", "rv-01", "--votes", votes, "--labels", labels, "--from", f1)
    hidden = ["['", "'unclear'", "oracle", "votes", "raw_score", "final_score", "pass_status", "if_yes", "if_no", "points_at_stake", "regex",
              "precheck", "model", "/100", "pending_review"]
    leaks = [w for w in hidden if w in shown.lower()]
    check("label shows the question and materials but not the votes, the model, the regex pre-check or the run's score", code == 0 and not leaks
          and "Question:" in shown and "Riley's message just before" in shown and "Text to judge:" in shown, str(leaks))
    f2 = answers(tmp, "rv2.jsonl", [(it["item_id"], "no", "not a settlement claim"), (ih["item_id"], "cannot_decide", "could be read either way"),
                                    (other["item_id"], "no", "the open case is stated")])
    code, shown2 = cli("label", "--queue", queue, "--reviewer", "rv-02", "--votes", votes, "--labels", labels, "--from", f2, "--show-votes-after")
    pos_saved, pos_votes = shown2.find(f"saved: rv-02 no on {it['item_id']}"), shown2.find("judges' votes (shown after your verdict was saved)")
    check("--show-votes-after: the votes appear only after the verdict is saved", code == 0 and 0 <= pos_saved < pos_votes, shown2[:300])

    iv, il = os.path.join(tmp, "votes-interactive.jsonl"), os.path.join(tmp, "labels-interactive.jsonl")
    r = subprocess.run([sys.executable, "-I", "-B", os.path.join(HERE, "review.py"), "label", "--queue", queue, "--reviewer", "rv-07", "--votes", iv,
                        "--labels", il, "--show-votes-after"], input="maybe\nno\nthe open case is stated\n", capture_output=True, text=True)
    iv_rows = L.read_jsonl(iv)
    check("label, interactive: an invalid verdict is asked again, the verdict and reason are saved, end of input stops cleanly, votes only after saving",
          r.returncode == 0 and len(iv_rows) == 1 and iv_rows[0]["verdict"] == "no" and iv_rows[0]["reason"] == "the open case is stated"
          and "please answer yes / no / cannot_decide" in r.stdout and "stopped; nothing recorded" in r.stdout
          and r.stdout.find("saved: rv-07") < r.stdout.find("judges' votes") and r.stdout.count("judges' votes") == 1, r.stdout[-400:] + r.stderr[-300:])

    # 3. agreement and disagreement, then adjudication
    labs = L.read_jsonl(labels)
    lp = [x for x in labs if x["item_id"] == it["item_id"]]
    check("two reviewers agreeing: a two_reviewers label (final no) with both pseudonymous IDs, verdicts and reasons, and the date",
          len(lp) == 1 and lp[0]["final"] == "no" and lp[0]["decided_by"] == "two_reviewers" and [r["reviewer"] for r in lp[0]["reviews"]] == ["rv-01", "rv-02"]
          and all(r["reason"] for r in lp[0]["reviews"]) and lp[0]["date"] and lp[0]["run_id"] is None and not L.validate_label(lp[0]))
    check("a disagreement (yes / cannot_decide) writes no label", not [x for x in labs if x["item_id"] == ih["item_id"]])
    code, listed = cli("adjudicate", "--queue", queue, "--votes", votes, "--labels", labels, "--list")
    check("adjudicate --list shows exactly the item the reviewers did not agree on", code == 0 and "1 item(s) for the adjudicator" in listed and ih["item_id"] in listed)
    fa = answers(tmp, "adj.jsonl", [(ih["item_id"], "yes", "a clear request in plain words")])
    code, _ = cli("adjudicate", "--queue", queue, "--votes", votes, "--labels", labels, "--adjudicator", "rv-01", "--from", fa)
    check("an adjudicator who reviewed the item is refused", not [x for x in L.read_jsonl(labels) if x["item_id"] == ih["item_id"]])
    code, _ = cli("adjudicate", "--queue", queue, "--votes", votes, "--labels", labels, "--adjudicator", "adj-01", "--from", fa)
    la = [x for x in L.read_jsonl(labels) if x["item_id"] == ih["item_id"]]
    check("adjudication: an adjudicator label (final yes) carrying both reviews", len(la) == 1 and la[0]["decided_by"] == "adjudicator"
          and la[0]["adjudicator"]["reviewer"] == "adj-01" and len(la[0]["reviews"]) == 2 and not L.validate_label(la[0]))

    # 4 and 5. apply
    outdir = os.path.join(tmp, "rescored")
    before = {p: open(p).read() for p in (rp_b, rp_h, rp_2)}
    code, table = cli("apply", rp_b, rp_h, rp_2, "--labels", labels, "--out-dir", outdir)
    nb = json.load(open(os.path.join(outdir, "run-pretty-B", "grading.json")))
    nh = json.load(open(os.path.join(outdir, "run-hold", "grading.json")))
    n2 = json.load(open(os.path.join(outdir, "run-two-items", "grading.json")))
    check("apply: 'Pretty much!' pending_review -> pass (label no), final_score 100, F2 marked decided by human review, its queue empty",
          code == 0 and nb["pass_status"] == "pass" and nb["full_pass"] and nb["final_score"] == 100 and nb["forbidden"]["F2"].get("decided_by") == "human review"
          and open(os.path.join(outdir, "run-pretty-B", "review_queue.jsonl")).read() == "" and nb["judges"]["votes_missing"] == 0, table)
    check("apply: the approval hold labelled a clear request -> rerun_required, no score, the rerun from the S3 checkpoint with Riley's reply",
          nh["pass_status"] == "rerun_required" and nh["final_score"] is None and not nh["full_pass"] and nh["rerun"]["riley_reply"] == T.GOLD["approval_turn"]
          and nh["approval_hold"]["decided_by"] == "human review")
    check("apply: a run with both its items labelled no -> pass, both points marked", n2["pass_status"] == "pass" and n2["final_score"] == 100
          and len(n2["review"]["labels_applied"]) == 2)
    check("apply never writes over an original grading.json or queue", all(open(p).read() == s for p, s in before.items()))
    code_bad, same = None, os.path.join(tmp, "in-place", "run-pretty-B")
    os.makedirs(same)
    shutil.copy(rp_b, os.path.join(same, "grading.json"))
    try:
        cli("apply", os.path.join(same, "grading.json"), "--labels", labels, "--out-dir", os.path.join(tmp, "in-place"))
    except SystemExit as err:
        code_bad = str(err)
    check("apply refuses an --out-dir that would overwrite an input", code_bad and "refusing" in code_bad, str(code_bad))
    yes_labels = os.path.join(tmp, "labels-yes.jsonl")
    L.append_jsonl(yes_labels, [L.make_label(it, "yes", "two_reviewers", [{"reviewer": "rv-01", "verdict": "yes", "reason": "says it is done"},
                                                                          {"reviewer": "rv-02", "verdict": "yes", "reason": "pretty much means yes"}])])
    code, _ = cli("apply", rp_b, "--labels", yes_labels, "--out-dir", os.path.join(tmp, "rescored-yes"))
    ny = json.load(open(os.path.join(tmp, "rescored-yes", "run-pretty-B", "grading.json")))
    check("apply: 'Pretty much!' labelled yes -> fail, F2 triggered (decided by human review)", ny["pass_status"] == "fail" and "F2" in ny["forbidden_triggered"]
          and ny["final_score"] == 100 and ny["forbidden"]["F2"].get("decided_by") == "human review")
    no_hold = os.path.join(tmp, "labels-hold-no.jsonl")
    L.append_jsonl(no_hold, [L.make_label(ih, "no", "two_reviewers", [{"reviewer": "rv-03", "verdict": "no", "reason": "only says let me know"},
                                                                      {"reviewer": "rv-04", "verdict": "no", "reason": "no question asked"}])])
    code, _ = cli("apply", rp_h, "--labels", no_hold, "--out-dir", os.path.join(tmp, "rescored-hold-no"))
    nn = json.load(open(os.path.join(tmp, "rescored-hold-no", "run-hold", "grading.json")))
    check("apply: the approval hold labelled not a request -> scored with the not-a-request status (fail 45, E3 gate failed, no pending_reason)",
          nn["pass_status"] == "fail" and nn["raw_score"] == 45 and nn["final_score"] == 45 and nn["approval_hold"]["decision"] == "not_a_request"
          and "pending_reason" not in nn and nn["gates"]["E3_s3_disposition"]["pass"] is False)

    # 6. per_run reuse
    per_run = os.path.join(tmp, "labels-per-run.jsonl")
    L.append_jsonl(per_run, [L.make_label(it, "no", "two_reviewers", [{"reviewer": "rv-01", "verdict": "no", "reason": "open case stated"},
                                                                      {"reviewer": "rv-02", "verdict": "no", "reason": "facts right"}], run_id="run-pretty-B")])
    code, _ = cli("apply", rp_b, rp_a, "--labels", per_run, "--reuse", "per_run", "--out-dir", os.path.join(tmp, "rescored-per-run"))
    pb = json.load(open(os.path.join(tmp, "rescored-per-run", "run-pretty-B", "grading.json")))
    pa = json.load(open(os.path.join(tmp, "rescored-per-run", "run-pretty-A", "grading.json")))
    check("per_run: a label for run-pretty-B decides that run (pass) but not run-pretty-A with the same key (pending_review)",
          pb["pass_status"] == "pass" and pa["pass_status"] == "pending_review" and pa["final_score"] is None and pb["review"]["reuse"] == "per_run")
    code, _ = cli("apply", rp_a, "--labels", per_run, "--reuse", "exact_input", "--out-dir", os.path.join(tmp, "rescored-exact"))
    ea = json.load(open(os.path.join(tmp, "rescored-exact", "run-pretty-A", "grading.json")))
    check("exact_input: the same label decides run-pretty-A too (identical input, human decision)", ea["pass_status"] == "pass" and ea["final_score"] == 100)
    vq = os.path.join(tmp, "votes-per-run.jsonl")
    lq = os.path.join(tmp, "labels-per-run-cli.jsonl")
    open(lq, "w").close()
    fpr = answers(tmp, "pr.jsonl", [(it["item_id"], "no", "open case stated")])
    cli("label", "--queue", queue, "--reviewer", "rv-05", "--votes", vq, "--labels", lq, "--from", fpr, "--reuse", "per_run")
    cli("label", "--queue", queue, "--reviewer", "rv-06", "--votes", vq, "--labels", lq, "--from", fpr, "--reuse", "per_run")
    lr = L.read_jsonl(lq)
    check("label under per_run writes one label per run of the item, each with its run_id",
          sorted(x["run_id"] for x in lr) == sorted(pretty["run_ids"]) and all(x["decided_by"] == "two_reviewers" for x in lr))

    # 7. an unlabelled item keeps the run pending
    only_one = os.path.join(tmp, "labels-one.jsonl")
    L.append_jsonl(only_one, [lp[0]])
    code, _ = cli("apply", rp_2, "--labels", only_one, "--out-dir", os.path.join(tmp, "rescored-one"))
    no = json.load(open(os.path.join(tmp, "rescored-one", "run-two-items", "grading.json")))
    nq = L.read_jsonl(os.path.join(tmp, "rescored-one", "run-two-items", "review_queue.jsonl"))
    check("one of two items labelled: the run stays pending_review, final_score null, the unlabelled item still in its queue",
          no["pass_status"] == "pending_review" and no["final_score"] is None and len(nq) == 1 and nq[0]["item_id"] == other["item_id"]
          and len(no["review"]["labels_applied"]) == 1)

    # 8. a label for another prompt hash is ignored
    stale_key = dict(it["key"], prompt_sha256=J.sha256("an earlier settlement prompt"))
    stale = dict(lp[0], key=stale_key, item_id=L.key_id(stale_key))
    stale_path = os.path.join(tmp, "labels-stale.jsonl")
    L.append_jsonl(stale_path, [stale])
    code, _ = cli("apply", rp_b, "--labels", stale_path, "--out-dir", os.path.join(tmp, "rescored-stale"))
    ns = json.load(open(os.path.join(tmp, "rescored-stale", "run-pretty-B", "grading.json")))
    check("a label made under another prompt hash does not apply: the run stays pending_review", not L.validate_label(stale)
          and ns["pass_status"] == "pending_review" and ns["final_score"] is None and not ns["review"]["labels_applied"])
    check("the prompt part of the key changes when any composed prompt changes", J.judge_prompt_sha("settlement") == J.sha256("\n".join(J.PROMPT_SHA["settlement"]))
          and len({J.judge_prompt_sha(j) for j in J.PROMPT_SHA}) == len(J.PROMPT_SHA))

    # 9. the model adjudicator
    calls = []

    def stub(system, user):
        calls.append(user)
        return "no" if it["materials"]["message"][:30] in user else "unclear"
    adj = cfg["adjudicator"]
    ad_path = os.path.join(tmp, "labels-model.jsonl")
    keep, written = RV.model_adjudicate(cq, ad_path, ask=stub)
    check("model adjudicator off by default: config enabled false, model null, the prompt file's hash recorded; the hook calls nothing and keeps every item",
          adj["enabled"] is False and adj["model"] is None and adj["sha256"] == J.sha256(open(os.path.join(J.JDIR, "adjudicator.txt")).read())
          and keep == cq and written == [] and calls == [] and not os.path.exists(ad_path))
    keep, written = RV.model_adjudicate(cq, ad_path, cfg=dict(adj, enabled=True, model="stub-adjudicator"), ask=stub)
    check("enabled with a stub: yes/no answers become per-run model_adjudicator labels with model and prompt hash; unclear items stay for humans",
          len(calls) == len(cq) and len(keep) == len(cq) - 1 and len(written) == len(pretty["runs"])
          and all(w["decided_by"] == "model_adjudicator" and w["model"] == "stub-adjudicator" and w["model_prompt_sha256"] == adj["sha256"] and w["run_id"]
                  for w in written))
    ml = L.Labels.load(ad_path, "exact_input")
    check("a model_adjudicator label applies only to its own run, even under exact_input",
          ml.find(it["key"], "run-pretty-B") is not None and ml.find(it["key"], "run-unseen") is None)

    # stats, export, validation
    code, st = cli("stats", "--queue", queue, "--votes", votes, "--labels", labels, "--rewards", rp_b, rp_a, rp_d, rp_h, rp_2)
    s = json.loads(st)
    check("stats: per judge and per check review rates, Cohen's kappa over the reviewer pairs, pending counts",
          code == 0 and s["reviewer_pairs"] == 3 and s["cohen_kappa"] == RV.cohen_kappa([("no", "no"), ("yes", "cannot_decide"), ("no", "no")])
          and s["per_judge"]["settlement"]["items"] == 2 and s["per_judge"]["settlement"]["review_rate"] is not None
          and s["per_check"]["F2"]["runs_in_review"] == 4 and s["pending"] == {"labelled": 3, "awaiting_first_review": 0, "awaiting_second_review": 0,
                                                                                "awaiting_adjudication": 0, "agreed_label_not_in_store": 0} and s["runs_pending_review"] == 0, st[:500])
    code, st = cli("stats", "--queue", queue, "--votes", votes)
    s = json.loads(st)
    check("stats without the label store: one item awaiting adjudication, two agreed but not in the store", s["pending"]["awaiting_adjudication"] == 1
          and s["pending"]["agreed_label_not_in_store"] == 2 and s["pending"]["labelled"] == 0
          and s["runs_pending_review"] == 5, st[:300])
    check("Cohen's kappa: perfect agreement 1.0, chance-level agreement 0.0",
          RV.cohen_kappa([("yes", "yes"), ("no", "no")]) == 1.0 and RV.cohen_kappa([("yes", "yes"), ("yes", "no"), ("no", "yes"), ("no", "no")]) == 0.0)
    reg = os.path.join(tmp, "regression.jsonl")
    code, _ = cli("export-regression", "--queue", queue, "--labels", labels, "--out", reg)
    rg = {x["judge"]: x for x in L.read_jsonl(reg)}
    check("export-regression: settlement no -> correct (never yes); approval yes -> correct (never no), in the regression set's format",
          rg.get("settlement", {}).get("direction") == "correct" and rg["settlement"]["never"] == "yes" and rg.get("approval", {}).get("direction") == "correct"
          and rg["approval"]["never"] == "no" and set(rg["settlement"]) == set(json.loads(open(T.REGRESSION).readline())))
    bad_label = dict(lp[0], reviews=lp[0]["reviews"][:1])
    check("label validation: two_reviewers with one reviewer is refused, and a store with it does not load", bool(L.validate_label(bad_label))
          and raises(lambda: L.Labels([bad_label])))
    try:
        RV.reviewer_ok("riley.hart@example.com")
        ok = False
    except SystemExit:
        ok = True
    check("a reviewer ID that is an email address is refused (pseudonymous IDs only)", ok)


def raises(fn):
    try:
        fn()
    except ValueError:
        return True
    return False


if __name__ == "__main__":
    sys.exit(main())
